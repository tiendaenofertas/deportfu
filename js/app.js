let radarChartInstance = null;

// ==========================================
// CONFIGURACIÓN DINÁMICA DEL ADMIN
// ==========================================
let CONFIG_LOCKER = {
    activarMuro: false,
    clicsRequeridos: 2,
    segundos: 15,
    enlaces: {},
    banners: { superior: '', inferior: '' }
};

document.addEventListener('DOMContentLoaded', () => {
    // 1. Cargar la configuración del Panel de Admin (con antocaché)
    fetch('admin/config.json?v=' + new Date().getTime())
        .then(response => response.json())
        .then(data => {
            CONFIG_LOCKER = data;
            construirBotonesLocker();
        })
        .catch(err => console.log("Aún no hay configuración del admin, usando por defecto."));

    // 2. Configurar el botón principal de analizar
    const btnAnalizar = document.getElementById('btn-analizar');
    btnAnalizar.addEventListener('click', () => {
        const local = document.getElementById('input-local').value.trim();
        const visitante = document.getElementById('input-visitante').value.trim();
        const esNeutral = document.getElementById('check-neutral').checked;
        const importance = document.getElementById('select-importance').value;

        if (!local || !visitante) {
            alert("Por favor ingresa el nombre de ambos equipos.");
            return;
        }

        realizarPrediccion(local, visitante, esNeutral, importance);
    });
});

function realizarPrediccion(local, visitante, esNeutral, importance) {
    document.getElementById('resultados').style.display = 'none';
    
    // Solo ocultamos el modal si existe
    const lockerModal = document.getElementById('ad-locker-modal');
    if(lockerModal) lockerModal.style.display = 'none';
    
    document.getElementById('loader').style.display = 'block';

    fetch(`api/predict.php?local=${encodeURIComponent(local)}&visitante=${encodeURIComponent(visitante)}&neutral=${esNeutral}&importance=${importance}`)
        .then(response => response.json())
        .then(data => {
            document.getElementById('loader').style.display = 'none';
            if(data.error) return alert("Error de la IA: " + data.mensaje);
            
            renderDashboard(data, local, visitante, esNeutral);
            
            // --- DECISIÓN DEL MURO ---
            if (CONFIG_LOCKER.activarMuro && lockerModal) {
                lockerModal.style.display = 'flex';
                // Si por alguna razón pide 0 clics, iniciamos el contador automático
                if(CONFIG_LOCKER.clicsRequeridos <= 0) {
                    iniciarContadorLocker();
                }
            } else {
                document.getElementById('resultados').style.display = 'grid';
            }
        })
        .catch(error => {
            console.error('Error:', error);
            document.getElementById('loader').style.display = 'none';
            alert("Hubo un error de conexión con el servidor.");
        });
}

// ==========================================
// LÓGICA DEL MURO DE PUBLICIDAD (LOCKER) Y BANNERS (FASE 3)
// ==========================================
let clicsActuales = 0;
let lockerTimerInterval = null;
let segundosRestantes = 15;
let requiereClicBanner = false;
let bannerClickeado = false;

function construirBotonesLocker() {
    const container = document.querySelector('.locker-buttons');
    if (!container) return;
    
    container.innerHTML = ''; // Limpiamos los botones viejos
    let count = 1;

    // Creamos los botones basados en los enlaces configurados
    if (CONFIG_LOCKER.enlaces) {
        for (const [key, url] of Object.entries(CONFIG_LOCKER.enlaces)) {
            if (url.trim() !== '') {
                const a = document.createElement('a');
                a.href = url;
                a.target = '_blank';
                a.className = 'btn-ad-link';
                a.onclick = function() { registrarClicAd(this); };
                a.textContent = `CLIC ${count} - ABRIR ENLACE DE PATROCINADOR`;
                container.appendChild(a);
                count++;
            }
        }
    }

    const totalEnlaces = count - 1;
    if(CONFIG_LOCKER.clicsRequeridos > totalEnlaces) {
        CONFIG_LOCKER.clicsRequeridos = totalEnlaces; // Evita pedir más clics que enlaces disponibles
    }

    segundosRestantes = CONFIG_LOCKER.segundos || 15;
    
    const clickCounter = document.getElementById('click-counter');
    if(clickCounter) clickCounter.textContent = `Clics: 0 / ${CONFIG_LOCKER.clicsRequeridos}`;
    
    const lockerTimer = document.querySelector('.locker-timer');
    if(lockerTimer) lockerTimer.innerHTML = `⏳ Espera <span id="time-left">${segundosRestantes}</span> segundos...`;

    // Inyectar Banners HTML del Admin
    if(CONFIG_LOCKER.banners) {
        const bannerTop = document.getElementById('locker-banner-top');
        const bannerBottom = document.getElementById('locker-banner-bottom');
        if(bannerTop) bannerTop.innerHTML = CONFIG_LOCKER.banners.superior || '';
        if(bannerBottom) bannerBottom.innerHTML = CONFIG_LOCKER.banners.inferior || '';
    }
}

function registrarClicAd(elementoBoton) {
    if (elementoBoton.classList.contains('clicked')) return; 

    elementoBoton.classList.add('clicked');
    elementoBoton.textContent = "✅ ENLACE VISITADO";
    clicsActuales++;
    
    const clickCounter = document.getElementById('click-counter');
    if(clickCounter) clickCounter.textContent = `Clics: ${clicsActuales} / ${CONFIG_LOCKER.clicsRequeridos}`;

    if (clicsActuales >= CONFIG_LOCKER.clicsRequeridos) {
        iniciarContadorLocker();
    }
}

function iniciarContadorLocker() {
    if (lockerTimerInterval) clearInterval(lockerTimerInterval);
    
    const timeDisplay = document.getElementById('time-left');
    
    lockerTimerInterval = setInterval(() => {
        segundosRestantes--;
        if(timeDisplay) timeDisplay.textContent = segundosRestantes;

        if (segundosRestantes <= 0) {
            clearInterval(lockerTimerInterval);
            activarFaseBanners(); // Pasamos a la exigencia del banner publicitario
        }
    }, 1000);
}

// FASE 3: Obligar al usuario a clicar el Banner (Truco del Blur)
function activarFaseBanners() {
    const lockerTimer = document.querySelector('.locker-timer');
    if(lockerTimer) lockerTimer.innerHTML = "✅ Tiempo completado.";
    
    const btnUnlock = document.getElementById('btn-unlock-results');
    if(!btnUnlock) return;
    
    // Cambiamos el botón para dar la instrucción final
    btnUnlock.textContent = "👇 HAZ CLIC EN CUALQUIER ANUNCIO PARA ANALIZAR 👇";
    btnUnlock.style.background = "#f59e0b"; // Naranja llamativo
    btnUnlock.style.color = "#000";
    
    requiereClicBanner = true;
    bannerClickeado = false;
}

// Evento Global: Detectar clics en iframes de anuncios publicitarios (Adsterra, Adsense, etc.)
window.addEventListener('blur', function() {
    if (requiereClicBanner && !bannerClickeado) {
        // Le damos 500ms al navegador para confirmar si el foco se fue al iframe del anuncio
        setTimeout(() => { marcarBannerClickeado(); }, 500);
    }
});

// Eventos directos: Detectar clics normales en imágenes de banners propios
document.addEventListener('click', function(e) {
    if (!requiereClicBanner) return;
    
    // Verificamos si el clic ocurrió dentro de los contenedores de banners
    const bannerTop = document.getElementById('locker-banner-top');
    const bannerBottom = document.getElementById('locker-banner-bottom');
    
    if ((bannerTop && bannerTop.contains(e.target)) || (bannerBottom && bannerBottom.contains(e.target))) {
        marcarBannerClickeado();
    }
});

function marcarBannerClickeado() {
    if (!requiereClicBanner) return;
    bannerClickeado = true;
    
    const btnUnlock = document.getElementById('btn-unlock-results');
    if(!btnUnlock) return;
    
    btnUnlock.classList.remove('btn-disabled');
    btnUnlock.disabled = false;
    btnUnlock.style.background = ""; // Restaurar estilo original
    btnUnlock.style.color = "";
    btnUnlock.textContent = "✅ VER RESULTADOS DEL PARTIDO";
    
    btnUnlock.onclick = () => {
        document.getElementById('ad-locker-modal').style.display = 'none';
        document.getElementById('resultados').style.display = 'grid';
        resetearLocker(); 
    };
}

function resetearLocker() {
    clicsActuales = 0;
    requiereClicBanner = false;
    bannerClickeado = false;
    if (lockerTimerInterval) clearInterval(lockerTimerInterval);
    
    construirBotonesLocker(); // Vuelve a construir desde cero
    
    const btnUnlock = document.getElementById('btn-unlock-results');
    if(btnUnlock) {
        btnUnlock.classList.add('btn-disabled');
        btnUnlock.disabled = true;
        btnUnlock.style.background = "";
        btnUnlock.style.color = "";
        btnUnlock.textContent = "VER RESULTADOS DEL PARTIDO";
    }
}

// ==========================================
// RENDERIZADO DEL DASHBOARD (DATOS IA)
// ==========================================
function renderHistorialDetallado(containerId, historialData) {
    const container = document.getElementById(containerId);
    if(!container) return;
    container.innerHTML = ''; 

    if (!historialData || historialData.length === 0) {
        container.innerHTML = '<span style="font-size:11px; color:#64748b;">Sin historial reciente</span>';
        return;
    }

    historialData.forEach(match => {
        const div = document.createElement('div');
        div.className = 'match-history-item';
        div.innerHTML = `
            <div class="result-dot ${match.result}"></div>
            <span class="opponent-name">vs ${match.opponent.substring(0, 10)}</span>
            <span class="score-display">${match.score}</span>
        `;
        container.appendChild(div);
    });
}

function renderDashboard(data, equipoLocal, equipoVisitante, esNeutral) {
    document.getElementById('name-local').textContent = equipoLocal.toUpperCase();
    document.getElementById('name-visitante').textContent = equipoVisitante.toUpperCase();
    
    renderHistorialDetallado('form-local-detail', data.form_detailed?.local);
    renderHistorialDetallado('form-visitante-detail', data.form_detailed?.away);

    const tagLocal = document.getElementById('tag-local');
    const tagVisitante = document.getElementById('tag-visitante');
    
    if (esNeutral) {
        tagLocal.textContent = 'Terreno Neutral';
        tagLocal.className = 'tag neutral-tag';
        tagVisitante.textContent = 'Terreno Neutral';
        tagVisitante.className = 'tag neutral-tag';
    } else {
        tagLocal.textContent = 'Local';
        tagLocal.className = 'tag local-tag';
        tagVisitante.textContent = 'Visitante';
        tagVisitante.className = 'tag away-tag';
    }

    const badge = document.getElementById('confidence-badge');
    badge.textContent = `Nivel de Confianza: ${data.confidence.text}`;
    if(data.confidence.level === 'high') { badge.style.backgroundColor = '#10b981'; badge.style.color = '#fff'; }
    else if(data.confidence.level === 'mid') { badge.style.backgroundColor = '#f59e0b'; badge.style.color = '#fff'; }
    else { badge.style.backgroundColor = '#f43f5e'; badge.style.color = '#fff'; }

    document.getElementById('label-odd-local').textContent = `CUOTA ${equipoLocal}`;
    document.getElementById('label-odd-visitante').textContent = `CUOTA ${equipoVisitante}`;
    document.getElementById('odd-local').textContent = data.market_odds.local;
    document.getElementById('odd-draw').textContent = data.market_odds.draw;
    document.getElementById('odd-away').textContent = data.market_odds.away;

    document.querySelectorAll('.value-badge').forEach(e => e.remove());

    const inyectarAlerta = (elementId, valueData) => {
        if (valueData && valueData.has_value) {
            const badge = document.createElement('div');
            badge.className = 'value-badge';
            badge.innerHTML = `🔥 VALOR (+${valueData.advantage_pct}%)`;
            document.getElementById(elementId).parentElement.appendChild(badge);
        }
    };

    if (data.value_bets) {
        inyectarAlerta('odd-local', data.value_bets.local);
        inyectarAlerta('odd-draw', data.value_bets.draw);
        inyectarAlerta('odd-away', data.value_bets.away);
    }

    document.getElementById('label-local').textContent = `Victoria ${equipoLocal}`;
    document.getElementById('label-visitante').textContent = `Victoria ${equipoVisitante}`;

    const pLocal = data.main_prediction.local_win;
    const pDraw = data.main_prediction.draw;
    const pAway = data.main_prediction.away_win;

    document.getElementById('pct-local').textContent = pLocal + '%';
    document.getElementById('pct-draw').textContent = pDraw + '%';
    document.getElementById('pct-away').textContent = pAway + '%';

    setTimeout(() => {
        document.getElementById('fill-local').style.width = pLocal + '%';
        document.getElementById('fill-draw').style.width = pDraw + '%';
        document.getElementById('fill-away').style.width = pAway + '%';
    }, 100);

    document.getElementById('goals-list').innerHTML = `
        <li><span style="color: #94a3b8;">Más de +1.5 goles</span><strong>${data.goals_market['+1.5']}%</strong></li>
        <li><span style="color: #94a3b8;">Más de +2.5 goles</span><strong>${data.goals_market['+2.5']}%</strong></li>
    `;

    document.getElementById('exact-score').textContent = data.special_markets.exact_score;
    document.getElementById('special-markets').innerHTML = `
        <li><span style="color: #94a3b8;">Ambos Marcan (Sí)</span> <strong>${data.special_markets.btts.yes}%</strong></li>
        <li><span style="color: #94a3b8;">Ambos Marcan (No)</span> <strong>${data.special_markets.btts.no}%</strong></li>
    `;

    if (data.transparencia) {
        document.getElementById('data-source').textContent = data.transparencia.fuente;
        document.getElementById('data-justification').textContent = data.transparencia.justificacion;
    }

    dibujarGrafico(equipoLocal, equipoVisitante, pLocal, pAway);
}

function dibujarGrafico(equipoLocal, equipoVisitante, probLocal, probVisitante) {
    const ctx = document.getElementById('radarChart').getContext('2d');
    if (radarChartInstance) radarChartInstance.destroy();

    let statsL = [probLocal + 15, probLocal, probLocal - 10, 80, probLocal + 5];
    let statsV = [probVisitante + 15, probVisitante, probVisitante - 10, 80, probVisitante + 5];

    radarChartInstance = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['Poder Ofensivo (xG)', 'Solidez Defensiva', 'Dinero Inteligente', 'Motivación', 'Rating Elo'],
            datasets: [
                { label: equipoLocal, data: statsL, backgroundColor: 'rgba(16, 185, 129, 0.2)', borderColor: 'rgba(16, 185, 129, 1)', borderWidth: 2 },
                { label: equipoVisitante, data: statsV, backgroundColor: 'rgba(244, 63, 94, 0.2)', borderColor: 'rgba(244, 63, 94, 1)', borderWidth: 2 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: { r: { angleLines: { color: 'rgba(255, 255, 255, 0.1)' }, grid: { color: 'rgba(255, 255, 255, 0.1)' }, ticks: { display: false, min: 0, max: 100 } } },
            plugins: { legend: { labels: { color: '#f8fafc' } } }
        }
    });
}