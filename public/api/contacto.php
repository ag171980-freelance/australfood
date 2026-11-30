<?php
/**
 * Recibe el formulario de contacto de la landing y avisa por Telegram y por
 * mail. Alcanza con que salga por uno de los dos para dar la consulta por
 * recibida.
 *
 * La validación se repite acá entera: la del navegador es una cortesía para
 * la persona, no una defensa. Cualquiera puede postear a este archivo.
 *
 * Telegram se configura en config.php (ver config.ejemplo.php). Si ese
 * archivo no está, el aviso va sólo por mail. Ver README, sección
 * "El formulario de contacto".
 */

declare(strict_types=1);

/* --- Configuración ------------------------------------------------------ */

/* El token del bot no va en el repo: vive en config.php, al lado. */
if (is_file(__DIR__ . '/config.php')) {
    require __DIR__ . '/config.php';
}

/** A dónde llegan las consultas. */
const DESTINO = 'gutierrezalexisnicolas@gmail.com';

/**
 * Remitente. Tiene que ser una casilla del dominio desde el que se envía, o
 * el servidor de destino lo va a tratar como spam. No se usa el email de quien
 * completa el formulario: eso es falsificar el remitente y lo filtran igual.
 */
const REMITENTE = 'no-responder@australmenu.com.ar';

/** Copia local de cada consulta, por si el envío falla y hay que recuperarla. */
const BITACORA = __DIR__ . '/consultas.log';

/** Los mismos ids que exporta PLANES en src/data/contenido.ts. */
const PLANES = [
    'mensual' => 'Plan mensual',
    'anual'   => 'Plan anual',
    'unico'   => 'Pago único',
];

/* --- Utilidades --------------------------------------------------------- */

header('Content-Type: application/json; charset=utf-8');

function responder(int $codigo, array $cuerpo): never
{
    http_response_code($codigo);
    echo json_encode($cuerpo, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Saca saltos de línea de cualquier valor que termine dentro de una cabecera.
 * Sin esto, un "\r\nBcc: ..." en el nombre convierte el formulario en un relay
 * de spam. Es la inyección clásica de cabeceras de mail.
 */
function unaLinea(string $v): string
{
    return trim(preg_replace('/[\r\n]+/', ' ', $v));
}

/** Escapa texto de la persona para el modo HTML de Telegram. */
function h(string $v): string
{
    return htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Manda el aviso al chat de Telegram. Devuelve false si no está configurado o
 * si Telegram no lo aceptó; nunca corta la ejecución, porque detrás todavía
 * queda el mail.
 */
function avisarTelegram(string $html): bool
{
    if (!defined('TELEGRAM_TOKEN') || !defined('TELEGRAM_CHAT')
        || TELEGRAM_TOKEN === '' || TELEGRAM_CHAT === '') {
        return false;
    }

    $url = 'https://api.telegram.org/bot' . TELEGRAM_TOKEN . '/sendMessage';
    $json = json_encode([
        'chat_id'                  => TELEGRAM_CHAT,
        'text'                     => $html,
        'parse_mode'               => 'HTML',
        'disable_web_page_preview' => true,
    ], JSON_UNESCAPED_UNICODE);

    /* curl si está; si no, streams. Hay hostings con uno solo de los dos. */
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $json,
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 5,
        ]);
        $respuesta = curl_exec($ch);
    } else {
        $respuesta = @file_get_contents($url, false, stream_context_create(['http' => [
            'method'        => 'POST',
            'header'        => 'Content-Type: application/json',
            'content'       => $json,
            'timeout'       => 5,
            'ignore_errors' => true,
        ]]));
    }

    if (!is_string($respuesta)) {
        return false;
    }
    $r = json_decode($respuesta, true);
    return is_array($r) && ($r['ok'] ?? false) === true;
}

/* --- Entrada ------------------------------------------------------------ */

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['ok' => false, 'error' => 'Método no permitido.']);
}

$crudo = file_get_contents('php://input');
$datos = json_decode($crudo === false ? '' : $crudo, true);

if (!is_array($datos)) {
    responder(400, ['ok' => false, 'error' => 'No pudimos leer el formulario.']);
}

$campo = static fn(string $n): string => is_string($datos[$n] ?? null) ? trim($datos[$n]) : '';

$nombre   = $campo('nombre');
$apellido = $campo('apellido');
$email    = $campo('email');
$whatsapp = $campo('whatsapp');
$plan     = $campo('plan');
$mensaje  = $campo('mensaje');

/* --- Validación --------------------------------------------------------- */

$errores = [];

if ($nombre === '' || mb_strlen($nombre) > 80) {
    $errores[] = 'nombre';
}
if ($apellido === '' || mb_strlen($apellido) > 80) {
    $errores[] = 'apellido';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 160) {
    $errores[] = 'email';
}

$digitos = preg_replace('/\D/', '', $whatsapp);
if (strlen($digitos) < 8 || strlen($digitos) > 15) {
    $errores[] = 'whatsapp';
}

if (!array_key_exists($plan, PLANES)) {
    $errores[] = 'plan';
}
if (mb_strlen($mensaje) > 2000) {
    $errores[] = 'mensaje';
}

if ($errores !== []) {
    responder(422, [
        'ok'    => false,
        'error' => 'Revisá los datos: hay algún campo incompleto o mal cargado.',
        'campos' => $errores,
    ]);
}

/* --- Armado ------------------------------------------------------------- */

$nombreCompleto = unaLinea("$nombre $apellido");
$asunto = "Consulta de $nombreCompleto por el " . PLANES[$plan];

$cuerpo = implode("\n", [
    'Nombre:   ' . $nombreCompleto,
    'Email:    ' . $email,
    'WhatsApp: ' . $whatsapp . '  (https://wa.me/' . $digitos . ')',
    'Plan:     ' . PLANES[$plan],
    '',
    'Mensaje:',
    $mensaje === '' ? '(sin mensaje)' : $mensaje,
    '',
    '--',
    'Enviado desde el formulario de Austral Menú el ' . date('d/m/Y H:i'),
]);

$cabeceras = implode("\r\n", [
    'From: Austral Menu <' . REMITENTE . '>',
    /* Responder en el cliente de mail le contesta a la persona, no al sitio. */
    'Reply-To: ' . unaLinea($nombreCompleto) . ' <' . unaLinea($email) . '>',
    'Content-Type: text/plain; charset=UTF-8',
    'MIME-Version: 1.0',
]);

/* Se guarda antes de enviar: si el SMTP está mal configurado, la consulta
   igual queda registrada y no se pierde el contacto. */
@file_put_contents(
    BITACORA,
    '===== ' . date('c') . " =====\n" . $cuerpo . "\n\n",
    FILE_APPEND | LOCK_EX
);

/* --- Envío -------------------------------------------------------------- */

$aviso = implode("\n", [
    '<b>Nueva consulta · ' . h(PLANES[$plan]) . '</b>',
    '',
    h($nombreCompleto),
    h($email),
    'WhatsApp: ' . h($whatsapp) . ' · <a href="https://wa.me/' . $digitos . '">abrir chat</a>',
    '',
    $mensaje === '' ? '<i>(sin mensaje)</i>' : h($mensaje),
]);

/* Los dos van siempre, aunque el primero salga: el mail queda como respaldo
   con el Reply-To ya armado. */
$porTelegram = avisarTelegram($aviso);
$porMail     = @mail(DESTINO, $asunto, $cuerpo, $cabeceras, '-f' . REMITENTE);

if (!$porTelegram && !$porMail) {
    responder(502, [
        'ok'    => false,
        'error' => 'Guardamos tu consulta pero no nos llegó el aviso. Escribinos por WhatsApp.',
    ]);
}

responder(200, ['ok' => true]);
