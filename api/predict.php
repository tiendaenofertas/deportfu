<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

// ==========================================
// 1. LEER CONFIGURACIÓN DEL ADMIN
// ==========================================
$configFile = '../admin/config.json';
$limiteConsultas = 5; // Límite por defecto si no existe el archivo

if (file_exists($configFile)) {
    $config = json_decode(file_get_contents($configFile), true);
    if (isset($config['consultasPorIP'])) {
        $limiteConsultas = (int)$config['consultasPorIP'];
    }
}

// ==========================================
// 2. SISTEMA DE PROTECCIÓN POR IP
// ==========================================
function getUserIP() {
    if (!empty($_SERVER['HTTP_CLIENT_IP'])) { return $_SERVER['HTTP_CLIENT_IP']; }
    elseif (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) { return $_SERVER['HTTP_X_FORWARDED_FOR']; }
    else { return $_SERVER['REMOTE_ADDR']; }
}

$ipUsuario = getUserIP();
$logFile = 'ip_logs.json'; // Aquí guardaremos el conteo de las IPs
$tiempoEspera = 12 * 3600; // 12 horas en segundos
$tiempoActual = time();

// Leer registros históricos de IPs
$ipLogs = [];
if (file_exists($logFile)) {
    $ipLogs = json_decode(file_get_contents($logFile), true);
}

// Limpiar la "basura" (borrar consultas que se hicieron hace más de 12 horas)
foreach ($ipLogs as $ip => $datos) {
    $ipLogs[$ip] = array_filter($datos, function($timestamp) use ($tiempoActual, $tiempoEspera) {
        return ($tiempoActual - $timestamp) < $tiempoEspera;
    });
}

// Comprobar cuántas consultas ha hecho este usuario específico
$consultasUsuario = isset($ipLogs[$ipUsuario]) ? count($ipLogs[$ipUsuario]) : 0;

if ($consultasUsuario >= $limiteConsultas) {
    // 🛑 BLOQUEO ACTIVADO: El usuario superó el límite
    echo json_encode([
        "error" => true, 
        "mensaje" => "⏳ Límite de consultas alcanzado. Has realizado tus $limiteConsultas análisis gratuitos. Vuelve a intentarlo en 12 horas."
    ]);
    exit; // Detiene la ejecución aquí, no llama a la IA de Python
}

// ✅ APROBADO: Registramos esta nueva consulta y guardamos
if (!isset($ipLogs[$ipUsuario])) {
    $ipLogs[$ipUsuario] = [];
}
$ipLogs[$ipUsuario][] = $tiempoActual;
file_put_contents($logFile, json_encode($ipLogs));

// ==========================================
// 3. CONEXIÓN AL SERVIDOR PYTHON (LA IA)
// ==========================================
$equipoLocal = isset($_GET['local']) ? $_GET['local'] : "Colombia";
$equipoVisitante = isset($_GET['visitante']) ? $_GET['visitante'] : "Peru";
$esNeutral = isset($_GET['neutral']) ? $_GET['neutral'] : "false";
$importance = isset($_GET['importance']) ? $_GET['importance'] : "league";

// Construimos la URL con los datos para Python
$url_api_python = "https://negrorjrandi.pythonanywhere.com/predict?local=" . urlencode($equipoLocal) . "&visitante=" . urlencode($equipoVisitante) . "&neutral=" . urlencode($esNeutral) . "&importance=" . urlencode($importance);

$ch = curl_init();
curl_setopt($ch, CURLOPT_URL, $url_api_python);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_TIMEOUT, 15);
curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

$respuesta_json = curl_exec($ch);
$http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

// Enviamos la respuesta final a la página web
if ($http_code == 200 && $respuesta_json) {
    echo $respuesta_json;
} else {
    echo json_encode(["error" => true, "mensaje" => "Error de conexión con el motor de Inteligencia Artificial."]);
}
?>
