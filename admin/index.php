<?php
$configFile = 'config.json';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $configData = [
        'enlaces' => [
            'clic1' => $_POST['clic1'] ?? '',
            'clic2' => $_POST['clic2'] ?? '',
            'clic3' => $_POST['clic3'] ?? ''
        ],
        'clicsRequeridos' => (int)($_POST['clicsRequeridos'] ?? 2),
        'segundos' => (int)($_POST['segundos'] ?? 15),
        'activarMuro' => isset($_POST['activarMuro']) ? true : false,
        'consultasPorIP' => (int)($_POST['consultasPorIP'] ?? 5),
        // NUEVO: Guardar códigos de banners
        'banners' => [
            'superior' => $_POST['bannerSuperior'] ?? '',
            'inferior' => $_POST['bannerInferior'] ?? ''
        ]
    ];

    file_put_contents($configFile, json_encode($configData));
    $mensaje = "¡Configuraciones guardadas con éxito!";
}

$configActual = [];
if (file_exists($configFile)) {
    $configActual = json_decode(file_get_contents($configFile), true);
} else {
    $configActual = [
        'enlaces' => ['clic1' => '', 'clic2' => '', 'clic3' => ''],
        'clicsRequeridos' => 2, 'segundos' => 15, 'activarMuro' => false, 'consultasPorIP' => 5,
        'banners' => ['superior' => '', 'inferior' => '']
    ];
}
// Asegurar que existan los banners si el archivo JSON es viejo
if(!isset($configActual['banners'])) {
    $configActual['banners'] = ['superior' => '', 'inferior' => ''];
}
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Panel de Administración - Predicción Pro</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f6f9; margin: 0; padding: 20px; color: #333; }
        .admin-container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        h1 { border-bottom: 2px solid #3b82f6; padding-bottom: 10px; margin-top: 0; }
        .form-section { background: #f8fafc; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 25px; }
        .form-section h3 { margin-top: 0; color: #1e293b; font-size: 18px;}
        label { display: block; font-weight: 600; margin-bottom: 8px; font-size: 14px; }
        input[type="text"], input[type="number"], textarea { width: 100%; padding: 10px; margin-bottom: 15px; border: 1px solid #cbd5e1; border-radius: 5px; box-sizing: border-box; font-family: monospace;}
        .checkbox-container { display: flex; align-items: center; margin-bottom: 15px; }
        .checkbox-container input { margin-right: 10px; }
        button { background-color: #1e293b; color: white; border: none; padding: 12px 20px; border-radius: 5px; cursor: pointer; font-weight: bold; width: 100%; font-size: 16px; transition: background 0.3s; }
        button:hover { background-color: #0f172a; }
        .alert { background-color: #d1fae5; color: #065f46; padding: 15px; border-radius: 5px; margin-bottom: 20px; font-weight: bold; }
    </style>
</head>
<body>

<div class="admin-container">
    <h1>⚙️ Panel de Control Global</h1>
    <?php if (isset($mensaje)): ?><div class="alert"><?php echo $mensaje; ?></div><?php endif; ?>

    <form method="POST">
        <div class="form-section">
            <div class="checkbox-container">
                <input type="checkbox" id="activarMuro" name="activarMuro" <?php echo $configActual['activarMuro'] ? 'checked' : ''; ?>>
                <label for="activarMuro" style="margin-bottom:0; font-size: 16px;"><strong>Activar Muro Obligatorio (Locker)</strong></label>
            </div>
        </div>

        <div class="form-section">
            <h3>Paso 1: Muro de Enlaces (Popups)</h3>
            <label>Clics obligatorios:</label>
            <input type="number" name="clicsRequeridos" value="<?php echo $configActual['clicsRequeridos']; ?>" min="1" max="3">
            <label>URL Clic 1:</label>
            <input type="text" name="clic1" value="<?php echo $configActual['enlaces']['clic1']; ?>">
            <label>URL Clic 2:</label>
            <input type="text" name="clic2" value="<?php echo $configActual['enlaces']['clic2']; ?>">
        </div>

        <div class="form-section">
            <h3>Paso 2: Segundos del Contador</h3>
            <label>Tiempo de espera antes del último paso:</label>
            <input type="number" name="segundos" value="<?php echo $configActual['segundos']; ?>" min="0">
        </div>

        <div class="form-section">
            <h3>Paso 3: Banners de Publicidad (Clic Final)</h3>
            <label>Código Banner Superior (HTML):</label>
            <textarea name="bannerSuperior" rows="4" placeholder='<a href="..."><img src="..."></a>'><?php echo htmlspecialchars($configActual['banners']['superior']); ?></textarea>

            <label>Código Banner Inferior (HTML):</label>
            <textarea name="bannerInferior" rows="4" placeholder='<script>...</script>'><?php echo htmlspecialchars($configActual['banners']['inferior']); ?></textarea>
        </div>

        <div class="form-section">
            <h3>Límites de API</h3>
            <label>Consultas por IP (cada 12h):</label>
            <input type="number" name="consultasPorIP" value="<?php echo $configActual['consultasPorIP']; ?>" min="1">
        </div>

        <button type="submit">Guardar Configuraciones</button>
    </form>
</div>

</body>
</html>