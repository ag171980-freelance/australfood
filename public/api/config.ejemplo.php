<?php
/**
 * Plantilla de config.php. Copiala como config.php en esta misma carpeta y
 * completala. config.php no se versiona (tiene el token del bot) y el
 * .htaccess bloquea pedirlo por navegador.
 *
 * Si config.php no existe, contacto.php funciona igual pero sólo por mail.
 */

declare(strict_types=1);

/** Token que da @BotFather al crear el bot. */
const TELEGRAM_TOKEN = '';

/**
 * A qué chat manda el bot. Es el chat.id que aparece en
 * https://api.telegram.org/bot<TOKEN>/getUpdates después de escribirle al bot.
 * Para un grupo: agregar el bot al grupo y usar el id del grupo (negativo).
 */
const TELEGRAM_CHAT = '';
