// game.js (Archivo completo y actualizado)

/**
 * Convierte una cantidad de una moneda a otra usando las tasas de cambio.
 * @param {number} amount - La cantidad a convertir.
 * @param {string} fromCurrency - La moneda de origen (ej. 'USD').
 * @param {string} toCurrency - La moneda de destino (ej. 'EUR').
 * @param {object} rates - El objeto de tasas de cambio (clientExchangeRates).
 * @returns {number} - La cantidad convertida.
 */
function convertCurrency(amount, fromCurrency, toCurrency, rates) {
    if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) {
        return amount;
    }
    if (rates[fromCurrency] && rates[fromCurrency][toCurrency]) {
        return amount * rates[fromCurrency][toCurrency];
    }
    if (rates[toCurrency] && rates[toCurrency][fromCurrency]) {
         return amount / rates[toCurrency][fromCurrency];
    }
    console.warn(`No se encontró tasa de cambio entre ${fromCurrency} y ${toCurrency}.`);
    return amount; 
}

// ▼▼▼ AÑADE ESTA FUNCIÓN AL PRINCIPIO DE game.js ▼▼▼
// La variable 'isMuted' la definiremos más abajo
function playSound(soundId) {
    // ¡Línea clave! Si está silenciado, no hace nada.
    if (isMuted) return;

    try {
        const soundElement = document.getElementById(`sound-${soundId}`);
        if (soundElement) {
            soundElement.currentTime = 0;
            soundElement.play();
        }
    } catch (error) {
        console.warn(`No se pudo reproducir el sonido: ${soundId}`, error);
    }
}
// ▲▲▲ FIN DE LA FUNCIÓN A AÑADIR ▲▲▲

// SOLUCIÓN AL ERROR: El error muestra "convertcurrency" en minúsculas, 
// lo que probablemente es una errata en alguna parte del código. 
// Para solucionarlo de forma segura, creamos un alias que apunta a la función correcta.
const convertcurrency = convertCurrency;


// Nueva función simple para mostrar el modal de fondos insuficientes
function showInsufficientFundsModal(requiredText, missingText) {
    const modal = document.getElementById('simple-funds-modal');
    const messageEl = document.getElementById('simple-funds-message');
    const closeBtn = document.getElementById('simple-funds-close-btn');

    if (!modal || !messageEl || !closeBtn) {
        console.error("No se encontraron los elementos del nuevo modal de fondos.");
        alert(`Fondos Insuficientes:\nNecesitas: ${requiredText}\nTe faltan: ${missingText}`);
        return;
    }

    messageEl.innerHTML = `Necesitas <strong>${requiredText}</strong> para unirte.<br>Te faltan <strong style="color: #ff4444;">${missingText}</strong>.`;

    closeBtn.textContent = 'Aceptar'; // Aseguramos el texto por defecto
    closeBtn.onclick = () => { modal.style.display = 'none'; };
    modal.style.display = 'flex';
}

function showRematchFundsModal(requiredText, missingText) {
    const modal = document.getElementById('simple-funds-modal');
    const messageEl = document.getElementById('simple-funds-message');
    const actionBtn = document.getElementById('simple-funds-close-btn');

    if (!modal || !messageEl || !actionBtn) return;

    messageEl.innerHTML = `No tienes fondos suficientes para la revancha.<br>Necesitas <strong>${requiredText}</strong>.<br>Te faltan <strong style="color: #ff4444;">${missingText}</strong>.`;

    // Cambiamos el texto y la acción del botón
    actionBtn.textContent = 'Volver al Lobby';
    actionBtn.onclick = () => {
        modal.style.display = 'none';
        goBackToLobby(); // Esta función ya se encarga de sacar al jugador de la mesa
    };

    modal.style.display = 'flex';
}

// --- INICIO: SCRIPT DE PUENTE (BRIDGE) ---

// ▼▼▼ PEGA LA FUNCIÓN COMPLETA AQUÍ ▼▼▼
function showToast(msg, duration = 3000) {
    const toast = document.getElementById('toast');
    if (!toast) {
        console.error("Elemento 'toast' no encontrado en el DOM.");
        return;
    }
    toast.textContent = msg;
    toast.classList.add('show');
    // Usamos un temporizador para ocultar el toast después de la duración
    setTimeout(() => {
        toast.classList.remove('show');
    }, duration);
}
// ▲▲▲ FIN DEL CÓDIGO A PEGAR ▲▲▲

function showLobbyView() {
    document.body.classList.remove('game-active'); // >> AÑADE ESTA LÍNEA <<
    document.getElementById('lobby-overlay').style.display = 'flex';
    document.getElementById('game-container').style.display = 'none';
    hideOverlay('ready-overlay'); // Asegurarse que el overlay se oculte al volver
    if (typeof scaleAndCenterLobby === 'function') {
        scaleAndCenterLobby();
    }
    if (typeof updateLobbyCreditsDisplay === 'function') {
        updateLobbyCreditsDisplay();
    }
}

function showGameView(settings) {
    // Redirige al jugador a la página del juego con el ID de la sala
    window.location.href = `/ludo.html?roomId=${settings.roomId}`;
}
// --- FIN: SCRIPT DE PUENTE (BRIDGE) ---

// ▼▼▼ PEGA LAS FUNCIONES AQUÍ ▼▼▼
function showOverlay(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.style.display = 'flex';
}

function hideOverlay(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.style.display = 'none';
}

// ▼▼▼ NUEVAS FUNCIONES DE AYUDA PARA EL MODAL DE FUNCIONES ▼▼▼
function showFunctionsModal() {
    showOverlay('functions-modal');
}
function hideFunctionsModal() {
    hideOverlay('functions-modal');
}
// ▼▼▼ FUNCIÓN showFunctionsModalOnce CON SEGURIDAD ▼▼▼
function showFunctionsModalOnce() {
    // LÍNEA DE SEGURIDAD: Si el usuario no ha iniciado sesión, esta función no hace nada.
    if (!document.body.classList.contains('is-logged-in')) {
        return;
    }

    // El resto de la lógica se mantiene igual
    if (localStorage.getItem('la51_functions_modal_shown') !== 'true') {
        showFunctionsModal();
        localStorage.setItem('la51_functions_modal_shown', 'true');
    }
}

// ▼▼▼ NUEVAS FUNCIONES PARA EL MODAL DE INFORMACIÓN DE BOTS ▼▼▼
function showBotInfoModal() {
    showOverlay('bot-info-modal');
}
function hideBotInfoModal() {
    hideOverlay('bot-info-modal');
}
function showBotInfoModalOnce() {
    if (localStorage.getItem('la51_bot_info_shown') !== 'true') {
        showBotInfoModal();
        localStorage.setItem('la51_bot_info_shown', 'true');
    }
}
// ▲▲▲ FIN DE LAS NUEVAS FUNCIONES ▲▲▲
// ▲▲▲ FIN DEL CÓDIGO A PEGAR ▲▲▲

const socket = io(window.location.origin, { autoConnect: false });

let spectatorMode = 'wantsToPlay'; // Variable global para controlar el modo espectador
let clientExchangeRates = {}; // Para guardar las tasas
let lastKnownRooms = []; // <-- AÑADE ESTA LÍNEA


// Variables globales para el estado del usuario (migración segura)
let currentUser = {
    username: '',
    userAvatar: '',
    userId: '',
    credits: 1000
};

socket.on('connect', () => {
    console.log('🔌 Conexión global con el servidor establecida. ID:', socket.id);
    socket.emit('requestInitialData'); // Un nuevo evento que crearemos en el servidor
});


// ▼▼▼ FUNCIÓN PWA INSTALL MODAL (GLOBAL) ▼▼▼
function showPwaInstallModal() {
    // 1. Comprueba si ya se mostró en esta sesión.
    if (sessionStorage.getItem('pwaModalShown')) {
        return;
    }

    // 2. Detecta si el usuario está en un dispositivo móvil.
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    if (isMobile) {
        const modal = document.getElementById('pwa-install-modal');
        const closeBtn = document.getElementById('btn-close-pwa-modal');
        const installBtn = document.getElementById('btn-install-pwa');

        if (modal && closeBtn) {
            // 3. Muestra el modal.
            modal.style.display = 'flex';

            // 4. Si la app es instalable (deferredPrompt existe), muestra el botón de instalar.
            if (installBtn && window.deferredPrompt) {
                installBtn.style.display = 'block';

                installBtn.onclick = async () => {
                    // Muestra el prompt de instalación nativo.
                    window.deferredPrompt.prompt();

                    // Espera a que el usuario responda.
                    const { outcome } = await window.deferredPrompt.userChoice;
                    console.log(`Respuesta del usuario al prompt de instalación: ${outcome}`);

                    // Limpiamos el prompt, ya que solo se puede usar una vez.
                    window.deferredPrompt = null;

                    // Ocultamos el modal y el botón de instalar después de la acción.
                    modal.style.display = 'none';
                };
            }

            // 5. El botón "Aceptar" simplemente cierra el modal.
            closeBtn.onclick = () => {
                modal.style.display = 'none';
            };

            // 6. Guarda una bandera para que no vuelva a aparecer en esta sesión.
            sessionStorage.setItem('pwaModalShown', 'true');
        }
    }
}
// ▲▲▲ FIN DE LA FUNCIÓN PWA INSTALL MODAL ▲▲▲

// --- INICIO: SCRIPT DEL LOBBY ---
(function(){

    socket.on('updateRoomList', (serverRooms) => {
        lastKnownRooms = serverRooms || [];
        renderRoomsOverview(lastKnownRooms);
    });

    socket.on('userStateUpdated', (userState) => {
        console.log('Estado de usuario actualizado:', userState);
        currentUser.credits = userState.credits;
        currentUser.currency = userState.currency;

        if (typeof updateLobbyCreditsDisplay === 'function') {
            updateLobbyCreditsDisplay();
        }
        
        renderRoomsOverview(lastKnownRooms); 
    });

    // ▼▼▼ FUNCIÓN PARA RENDERIZAR LISTA DE JUGADORES ▼▼▼
    function renderOnlineUsers(userList = []) {
        const listElement = document.getElementById('online-users-list');
        if (!listElement) return;

        listElement.innerHTML = ''; // Limpia la lista actual

        // Ordena la lista alfabéticamente por nombre de usuario
        userList.sort((a, b) => a.username.localeCompare(b.username));

        userList.forEach(user => {
            const li = document.createElement('li');
            const statusClass = user.status === 'Jugando' ? 'status-playing' : 'status-lobby';
            li.innerHTML = `
                <span>${user.username}</span>
                <span class="user-status ${statusClass}">${user.status}</span>
            `;
            listElement.appendChild(li);
        });
    }
    // ▲▲▲ FIN: FUNCIÓN AÑADIDA ▲▲▲

    // ▼▼▼ LISTENER PARA ACTUALIZAR LISTA DE USUARIOS ▼▼▼
    socket.on('updateUserList', (userList) => {
        renderOnlineUsers(userList);
    });
    // ▲▲▲ FIN: LISTENER AÑADIDO ▲▲▲

    // ▼▼▼ AÑADE ESTOS DOS LISTENERS DENTRO DE LA LÓGICA DEL LOBBY ▼▼▼
    socket.on('lobbyChatHistory', (history) => {
        console.log('Historial del chat del lobby recibido.');
        renderLobbyChat(history);
    });

    socket.on('lobbyChatUpdate', (newMessage) => {
        addLobbyChatMessage(newMessage);
    });
    // ▲▲▲ FIN DE LOS NUEVOS LISTENERS ▲▲▲

    socket.on('exchangeRatesUpdate', (rates) => {
        console.log('Tasas de cambio actualizadas:', rates);
        clientExchangeRates = rates;
        renderRoomsOverview(lastKnownRooms);
    });

    socket.on('roomCreatedSuccessfully', (roomData) => {
        showGameView({ ...roomData, isPractice: false });
    });
    
    socket.on('joinedRoomSuccessfully', (roomData) => {
        showGameView({ ...roomData, isPractice: false });
    });

    socket.on('joinError', (message) => {
        console.error('Error al unirse a la sala:', message);
        showToast(`Error: ${message}`, 4000);
    });

    // ▼▼▼ AÑADE ESTE LISTENER ▼▼▼
    socket.on('roomCreationFailed', (data) => {
        console.error('Error al crear la sala:', data.message);
        // Usamos showToast, que ya existe y es no-bloqueante
        showToast(`Error al crear la sala: ${data.message}`, 5000); 
    });
    // ▲▲▲ FIN DEL LISTENER AÑADIDO ▲▲▲

    // ▼▼▼ AÑADE ESTE LISTENER COMPLETO ▼▼▼
    socket.on('potUpdated', (data) => {
        const potContainer = document.getElementById('game-pot-container');
        if (!potContainer) return;

        const potValueEl = potContainer.querySelector('.pot-value');
        if (!potValueEl) return;

        potValueEl.textContent = data.newPotValue;

        // Aplicamos la nueva animación de pulso al valor numérico
        if (data.isPenalty) {
            potValueEl.classList.add('pot-updated');

            setTimeout(() => {
                potValueEl.classList.remove('pot-updated');
            }, 600); // Coincide con la duración de la nueva animación
        }
    });
    // ▲▲▲ FIN DEL NUEVO LISTENER ▲▲▲

    socket.on('joinedAsSpectator', (gameState) => {
        console.log('Te has unido como espectador. Pasando control a la vista de juego...');
        showGameView({ ...gameState, isSpectator: true });
    });

    socket.on('waitingConfirmed', () => {
        showToast('¡Listo! Te sentarás automáticamente cuando empiece la revancha.', 4000);
        addChatMessage(null, 'Estás en la lista de espera para la siguiente partida.', 'system');
    });


    function clearAllData() {
        const usersToKeep = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('registered_user_')) {
                usersToKeep[key] = localStorage.getItem(key);
            }
        }
        localStorage.clear();
        Object.keys(usersToKeep).forEach(key => {
            localStorage.setItem(key, usersToKeep[key]);
        });
        console.log('Cache limpiado - Estado reiniciado');
    }
    
    // clearAllData(); // <-- LÍNEA COMENTADA
    
    const MAX_SEATS = 4;
    function uid(prefix='id') { return prefix + '-' + Math.random().toString(36).slice(2,9); }
    function nowTs(){ return Date.now(); }
    
    const body = document.body;
    const lobbyOverlay = document.getElementById('lobby-overlay');
    const overlayContent = document.querySelector('.overlay-content');
    const chatEl = document.getElementById('lobby-chat');
    const chatInput = document.getElementById('lobby-chat-input-textarea');
    const roomsOverviewEl = document.getElementById('rooms-overview');
    const createRoomModal = document.getElementById('create-room-modal');
    const btnCreateRoomConfirm = document.getElementById('btn-create-room-confirm');
    const btnCreateRoomCancel = document.getElementById('btn-create-room-cancel');
    const betInput = document.getElementById('bet-input');
    const penaltyInput = document.getElementById('penalty-input');
    const createRoomError = document.getElementById('create-room-error');
    const btnRules = document.getElementById('btn-rules');
    const rulesModal = document.getElementById('rules-modal');
    const btnCloseRulesModal = document.getElementById('btn-close-rules-modal');
    const btnSendChat = document.getElementById('btn-send-chat');
    const btnLogout = document.getElementById('btn-logout');
    const userCreditsEl = document.getElementById('user-credits');
    const userAvatarEl = document.getElementById('user-avatar');
    const avatarInput = document.getElementById('avatar-input');
    const btnReloadCredits = document.getElementById('btn-reload-credits');
    const creditModal = document.getElementById('credit-modal');
    const btnCloseCreditModal = document.getElementById('btn-close-credit-modal');
    const loginModal = document.getElementById('login-modal');
    const loginUsernameInput = document.getElementById('login-username');
    const loginPasswordInput = document.getElementById('login-password');
    const loginError = document.getElementById('login-error');
    const btnLogin = document.getElementById('btn-login');
    const btnRegister = document.getElementById('btn-register');
    const registerModal = document.getElementById('register-modal');
    const registerNameInput = document.getElementById('register-name');
    const registerCountrySelect = document.getElementById('register-country');
    const registerWhatsAppInput = document.getElementById('register-whatsapp');
    const registerPasswordInput = document.getElementById('register-password');
    const registerConfirmPasswordInput = document.getElementById('register-confirm-password');
    const registerError = document.getElementById('register-error');
    const registerSuccess = document.getElementById('register-success');
    const btnRegisterSubmit = document.getElementById('btn-register-submit');
    const btnRegisterBack = document.getElementById('btn-register-back');
    const avatarGallery = document.getElementById('avatar-gallery');
    const avatarPreview = document.getElementById('avatar-preview');
    const avatarPreviewContainer = document.getElementById('avatar-preview-container');
    const registerAvatarUpload = document.getElementById('register-avatar-upload');
    const avatarCropModal = document.getElementById('avatar-crop-modal');
    const cropContainer = document.getElementById('crop-container');
    const cropImageWrapper = document.getElementById('crop-image-wrapper');
    const cropImagePreview = document.getElementById('crop-image-preview');
    const zoomSlider = document.getElementById('zoom-slider');
    const btnSaveCrop = document.getElementById('btn-save-crop');
    const btnCancelCrop = document.getElementById('btn-cancel-crop');
    let localPlayerId = localStorage.getItem('la51_local_player_id') || uid('p');
    localStorage.setItem('la51_local_player_id', localPlayerId);

    const countries = [
        { name: "España", code: "ES", phone: "+34" }, { name: "México", code: "MX", phone: "+52" },
        { name: "Argentina", code: "AR", phone: "+54" }, { name: "Colombia", code: "CO", phone: "+57" },
        { name: "Chile", code: "CL", phone: "+56" }, { name: "Perú", code: "PE", phone: "+51" },
        { name: "Venezuela", code: "VE", phone: "+58" }, { name: "Ecuador", code: "EC", phone: "+593" },
        { name: "Bolivia", code: "BO", phone: "+591" }, { name: "Paraguay", code: "PY", phone: "+595" },
        { name: "Uruguay", code: "UY", phone: "+598" }, { name: "Costa Rica", code: "CR", phone: "+506" },
        { name: "Panamá", code: "PA", phone: "+507" }, { name: "República Dominicana", code: "DO", phone: "+1" },
        { name: "Honduras", code: "HN", phone: "+504" }, { name: "El Salvador", code: "SV", phone: "+503" },
        { name: "Nicaragua", code: "NI", phone: "+505" }, { name: "Guatemala", code: "GT", phone: "+502" },
        { name: "Cuba", code: "CU", phone: "+53" }, { name: "Puerto Rico", code: "PR", phone: "+1" },
        { name: "Estados Unidos", code: "US", phone: "+1" }
    ];
    const defaultAvatars = [ 'https://i.pravatar.cc/150?img=1', 'https://i.pravatar.cc/150?img=2', 'https://i.pravatar.cc/150?img=3', 'https://i.pravatar.cc/150?img=4', 'https://i.pravatar.cc/150?img=5', 'https://i.pravatar.cc/150?img=6', 'https://i.pravatar.cc/150?img=7', 'https://i.pravatar.cc/150?img=8', 'https://i.pravatar.cc/150?img=9', 'https://i.pravatar.cc/150?img=10' ];
    let selectedAvatar = null;
    let currentPhonePrefix = '';
    let onCropCompleteCallback = null; // <-- AÑADE ESTA LÍNEA

    function scaleAndCenterLobby() {
        // ▼▼▼ PEGA ESTE BLOQUE COMPLETO AQUÍ DENTRO ▼▼▼
        // Este código desactiva el escalado en móviles y deja que el CSS funcione
        if (window.innerWidth <= 992) {
            const overlayContent = document.querySelector('.overlay-content');
            if (overlayContent) { // Añadimos una comprobación por si acaso
                overlayContent.style.transform = '';
                overlayContent.style.left = '';
                overlayContent.style.top = '';
                overlayContent.style.position = 'relative';
            }
            return; // <-- ESTA LÍNEA ES LA MÁS IMPORTANTE
        }
        // ▲▲▲ FIN DEL BLOQUE A PEGAR ▲▲▲

        if (window.getComputedStyle(lobbyOverlay).display === 'none' || !body.classList.contains('is-logged-in')) {
            overlayContent.style.transform = '';
            overlayContent.style.left = '';
            overlayContent.style.top = '';
            overlayContent.style.position = 'relative'; 
            return;
        }
        const lobbyWidth = 1100; const lobbyHeight = 700;
        const viewportWidth = window.innerWidth; const viewportHeight = window.innerHeight;
        const scale = Math.min(viewportWidth / lobbyWidth, viewportHeight / lobbyHeight);
        overlayContent.style.transformOrigin = 'top left';
        overlayContent.style.transform = `scale(${scale})`;
        const newWidth = lobbyWidth * scale; const newHeight = lobbyHeight * scale;
        const left = (viewportWidth - newWidth) / 2; const top = (viewportHeight - newHeight) / 2;
        overlayContent.style.position = 'absolute';
        overlayContent.style.left = `${left}px`;
        overlayContent.style.top = `${top}px`;
    }

    function updateCreditsDisplay() {
        const credits = currentUser.credits ?? 0;
        const currency = currentUser.currency || 'USD'; // Usamos USD como fallback
        let formattedText = 'Créditos ';

        // Usamos un formato especial para cada moneda
        if (currency === 'EUR') {
            // Ejemplo: Créditos 10€
            formattedText += credits.toLocaleString('es-ES') + '€';
        } else if (currency === 'COP') {
            // Ejemplo: Créditos 100.000 COP
            formattedText += credits.toLocaleString('es-CO') + ' ' + currency;
        } else {
            // Ejemplo para USD y otras futuras monedas: Créditos 20 USD
            formattedText += credits.toLocaleString() + ' ' + currency;
        }

        userCreditsEl.textContent = formattedText;
    }
    window.updateLobbyCreditsDisplay = updateCreditsDisplay;
    
    // ▼▼▼ REEMPLAZA EL LISTENER DEL avatarInput CON ESTE ▼▼▼
    avatarInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(evt) {
                // Llamamos al modal de recorte y le decimos qué hacer cuando se guarde
                openCropModal(evt.target.result, (croppedDataUrl) => {
                    userAvatarEl.src = croppedDataUrl; // Actualiza el avatar del lobby
                    currentUser.userAvatar = croppedDataUrl; // Actualiza la variable global
                    localStorage.setItem('userAvatar', croppedDataUrl); // Guarda en localStorage
                    showToast('Avatar actualizado con éxito.', 2500);
                });
            };
            reader.readAsDataURL(file);
        }
    });
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲

    btnReloadCredits.addEventListener('click', () => {
        // 1. Obtiene el nombre de usuario actual de la variable global.
        const username = currentUser.username || 'Usuario no identificado';

        // 2. Prepara el mensaje y lo codifica para una URL.
        const message = `Hola, mi nombre de usuario es ${username} y quiero recargar/retirar los créditos EN EL JUEGO LA 51. Me das información por favor. Gracias.`;
        const encodedMessage = encodeURIComponent(message);

        // 3. Selecciona los dos enlaces por su ID.
        const primaryLink = document.getElementById('whatsapp-link-primary');
        const secondaryLink = document.getElementById('whatsapp-link-secondary');

        // 4. Construye y asigna las URLs completas a los enlaces.
        if (primaryLink) {
            primaryLink.href = `https://wa.me/34665530984?text=${encodedMessage}`;
        }
        if (secondaryLink) {
            secondaryLink.href = `https://wa.me/573004280833?text=${encodedMessage}`;
        }

        // 5. Finalmente, muestra el modal ya con los enlaces listos.
        creditModal.style.display = 'flex';
    });
    btnCloseCreditModal.addEventListener('click', () => { creditModal.style.display = 'none'; });
    
    // ▼▼▼ LISTENERS PARA MODAL "OLVIDÉ MI CONTRASEÑA" ▼▼▼
    const btnForgotPassword = document.getElementById('btn-forgot-password');
    const forgotPasswordModal = document.getElementById('forgot-password-modal');
    const btnCloseForgotModal = document.getElementById('btn-close-forgot-modal');

    if (btnForgotPassword && forgotPasswordModal && btnCloseForgotModal) {
        btnForgotPassword.addEventListener('click', (e) => {
            e.preventDefault();
            forgotPasswordModal.style.display = 'flex';
        });

        btnCloseForgotModal.addEventListener('click', () => {
            forgotPasswordModal.style.display = 'none';
        });
    }
    // ▲▲▲ FIN LISTENERS "OLVIDÉ MI CONTRASEÑA" ▲▲▲
    
    btnRules.addEventListener('click', () => { rulesModal.style.display = 'flex'; });
    btnCloseRulesModal.addEventListener('click', () => { rulesModal.style.display = 'none'; });

    function createRoom() {
        createRoomError.style.display = 'none';
        betInput.value = 10;
        penaltyInput.value = 5;
        createRoomModal.style.display = 'flex';
    }

    function confirmCreateRoom() {
        const bet = parseInt(betInput.value);
        const penalty = parseInt(penaltyInput.value);
        
        // ▼▼▼ AÑADE ESTA LÍNEA ▼▼▼
        const currency = document.getElementById('create-room-currency').value;

        // ▼▼▼ AÑADE ESTA LÍNEA ▼▼▼
        const chosenColor = document.getElementById('host-color-select').value;

        // ▼▼▼ AÑADE ESTA LÍNEA ▼▼▼
        const pieceCount = parseInt(document.getElementById('piece-count-select').value, 10);

        if (isNaN(bet) || bet <= 0) {
            createRoomError.textContent = 'La apuesta debe ser un número positivo.';
            createRoomError.style.display = 'block';
            return;
        }
        if (isNaN(penalty) || penalty < 0) {
            createRoomError.textContent = 'La multa debe ser un número cero o positivo.';
            createRoomError.style.display = 'block';
            return;
        }
        const totalCostInRoomCurrency = bet + penalty; // El coste total es apuesta + multa.

        // Obtenemos los datos del usuario y la moneda de la mesa
        const userCredits = currentUser.credits ?? 0;
        const userCurrency = currentUser.currency || 'USD';
        const roomCurrency = document.getElementById('create-room-currency').value;

        let requiredAmountInUserCurrency = totalCostInRoomCurrency;

        // Hacemos la conversión solo si las monedas son diferentes
        if (roomCurrency !== userCurrency && clientExchangeRates[userCurrency] && clientExchangeRates[userCurrency][roomCurrency]) {
            requiredAmountInUserCurrency = totalCostInRoomCurrency / clientExchangeRates[userCurrency][roomCurrency];
        } else if (roomCurrency !== userCurrency && clientExchangeRates[roomCurrency] && clientExchangeRates[roomCurrency][userCurrency]) {
            requiredAmountInUserCurrency = totalCostInRoomCurrency * clientExchangeRates[roomCurrency][userCurrency];
        }

        // Comparamos los créditos del usuario con el coste convertido a su moneda
        if (userCredits < requiredAmountInUserCurrency) {
            const friendlyBet = bet.toLocaleString('es-ES');
            const friendlyPenalty = penalty.toLocaleString('es-ES');

            createRoomError.innerHTML = `Créditos insuficientes. <br>Para crear la mesa (${friendlyBet} + ${friendlyPenalty} de multa) necesitas el equivalente a <strong>${requiredAmountInUserCurrency.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${userCurrency}</strong>.`;
            createRoomError.style.display = 'block';
            return;
        }
        
        // MIGRACIÓN SEGURA: Usar variables globales con fallback a localStorage
        const username = currentUser.username || localStorage.getItem('username') || 'Jugador';
        const userAvatar = currentUser.userAvatar || localStorage.getItem('userAvatar') || defaultAvatars[0];
        const userId = currentUser.userId || localStorage.getItem('userId');
        
        const roomSettings = {
            username: username,
            userAvatar: userAvatar,
            userId: userId, // MIGRACIÓN SEGURA: Usar variables globales
            tableName: `Mesa de ${username}`,
            bet: bet,
            penalty: penalty,
            betCurrency: currency,
            chosenColor: chosenColor, // <-- AÑADE ESTA LÍNEA
            pieceCount: pieceCount // <-- AÑADE ESTA LÍNEA
        };
        socket.emit('createLudoRoom', roomSettings);
        createRoomModal.style.display = 'none';
    }

    btnCreateRoomConfirm.addEventListener('click', confirmCreateRoom);
    btnCreateRoomCancel.addEventListener('click', () => { createRoomModal.style.display = 'none'; });
    
    btnSendChat.addEventListener('click', () => {
        const txt = chatInput.value.trim();
        if (txt) sendChat(txt);
    });
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            btnSendChat.click();
        }
    });

    btnLogout.addEventListener('click', () => {
        socket.disconnect(); 
        
        // MIGRACIÓN SEGURA: Limpiar tanto variables globales como sessionStorage
        currentUser = {
            username: '',
            userAvatar: '',
            userId: '',
            credits: 1000
        };
        
        // ▼▼▼ REEMPLAZA localStorage por sessionStorage ▼▼▼
        sessionStorage.removeItem('username');
        sessionStorage.removeItem('userAvatar');
        sessionStorage.removeItem('userCredits');
        sessionStorage.removeItem('userId');

        // Limpiar credenciales de auto-login
        sessionStorage.removeItem('ludo_username');
        sessionStorage.removeItem('ludo_password');
        // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
        
        
        body.classList.remove('is-logged-in');
        window.removeEventListener('resize', scaleAndCenterLobby);
        scaleAndCenterLobby();
        lobbyOverlay.style.display = 'none';
        showLoginModal();
    });

    function getRoomStatePriority(r) {
        const seated = (r.seats || []).filter(Boolean).length;
        if (seated > 0) {
            if (r.state === 'playing') return 2;
            return 1;
        }
        return 3;
    }

    function handleJoinRoom(roomId, mode = 'wantsToPlay') {
        spectatorMode = mode;
        
        // MIGRACIÓN SEGURA: Usar variables globales con fallback a localStorage
        const user = {
            username: currentUser.username || localStorage.getItem('username') || 'Invitado',
            userAvatar: currentUser.userAvatar || localStorage.getItem('userAvatar') || defaultAvatars[0],
            userId: currentUser.userId || localStorage.getItem('userId') // MIGRACIÓN SEGURA: Usar variables globales
        };
        
        console.log(`[JoinRoom] Usuario: ${user.username} (ID: ${user.userId}) - Migración segura`);
        socket.emit('joinLudoRoom', { roomId, user });
    }

// REEMPLAZA LA FUNCIÓN renderRoomsOverview ENTERA CON ESTO:
// REEMPLAZA LA FUNCIÓN renderRoomsOverview ENTERA CON ESTA VERSIÓN MEJORADA
function renderRoomsOverview(rooms = []) {
    if (!roomsOverviewEl) return;
    roomsOverviewEl.innerHTML = ''; // Limpiar la vista

    // --- BOTÓN DE CREAR MESA (Sin cambios) ---
    const createTableItem = document.createElement('div');
    createTableItem.className = 'table-item no-rooms';
    createTableItem.innerHTML = `
        <div class="info">
            <p>${rooms.length === 0 ? 'No hay mesas. ¡Crea una!' : 'Crear una nueva mesa'}</p>
        </div>
        <div class="actions">
            <button class="play-button">Crear Mesa</button>
        </div>`;
    createTableItem.querySelector('button').onclick = createRoom;
    roomsOverviewEl.appendChild(createTableItem);

    if (!Array.isArray(rooms)) {
        console.error("Error: el dato 'rooms' recibido no es un array.", rooms);
        return;
    }

    // --- INICIO DE LAS MODIFICACIONES ---

    // 1. CREAMOS UNA FUNCIÓN AUXILIAR REUTILIZABLE PARA LAS CONVERSIONES
    // Esto nos permitirá usarla tanto para la apuesta como para la multa.
    const getConvertedValueHTML = (amount, fromCurrency) => {
        if (!currentUser.currency || fromCurrency === currentUser.currency || !clientExchangeRates) {
            return ''; // No se necesita conversión
        }
        
        let convertedAmount = 0;
        if (clientExchangeRates[fromCurrency] && clientExchangeRates[fromCurrency][currentUser.currency]) {
            convertedAmount = amount * clientExchangeRates[fromCurrency][currentUser.currency];
        } else if (clientExchangeRates[currentUser.currency] && clientExchangeRates[currentUser.currency][fromCurrency]) {
            convertedAmount = amount / clientExchangeRates[currentUser.currency][fromCurrency];
        }

        if (convertedAmount > 0) {
            const formattedAmount = convertedAmount.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            return `<span style="font-size: 0.75rem; color: #aaa;"> (Aprox. ${formattedAmount} ${currentUser.currency})</span>`;
        }
        return '';
    };

    // --- FIN DE LA MODIFICACIÓN 1 ---

    rooms.sort((a, b) => getRoomStatePriority(a) - getRoomStatePriority(b));

    rooms.forEach(roomData => {
        try {
            const div = document.createElement('div');
            div.className = 'table-item';

            const seated = (roomData.seats || []).filter(Boolean).length;
            const bet = parseInt(roomData.settings?.bet || 0);
            const penalty = parseInt(roomData.settings?.penalty || 0); // Obtenemos la multa
            const hostUsername = roomData.settings?.username || 'Desconocido';
            const isEffectivelyPlaying = roomData.state === 'playing' || roomData.state === 'post-game';
            const betCurrency = roomData.settings?.betCurrency || 'USD';

            // --- INICIO DE LA MODIFICACIÓN 2 ---
            // 2. USAMOS LA FUNCIÓN AUXILIAR PARA APUESTA Y MULTA
            const convertedBetHTML = getConvertedValueHTML(bet, betCurrency);
            const convertedPenaltyHTML = getConvertedValueHTML(penalty, betCurrency);
            // --- FIN DE LA MODIFICACIÓN 2 ---

            let stateText = isEffectivelyPlaying ? `Jugando (${seated} / 4)` : `En espera (${seated} / 4)`;
            const seatedPlayerNames = (roomData.seats || []).map(seat => seat ? seat.playerName : null).filter(Boolean);

            // Se actualiza el innerHTML para mostrar la multa con su conversión
            div.innerHTML = `
                <div class="info">
                    <div><strong>Mesa de:</strong> ${hostUsername}</div>
                    <div><strong>Estado:</strong> ${stateText}</div>
                    <div><strong>Apuesta:</strong> ${bet.toLocaleString('es-ES')} ${betCurrency}${convertedBetHTML}</div>
                    <div><strong>Multa:</strong> ${penalty.toLocaleString('es-ES')} ${betCurrency}${convertedPenaltyHTML}</div>
                    <div class="player-list"><strong>Jugadores:</strong> ${seatedPlayerNames.length > 0 ? seatedPlayerNames.join(', ') : '-'}</div>
                </div>
                <div class="actions"></div>
            `;

            const actionsContainer = div.querySelector('.actions');
            const btnEnter = document.createElement('button');
            btnEnter.textContent = 'Entrar';
            btnEnter.className = 'play-button';

            const isFull = seated >= 4;
            const requirementInRoomCurrency = bet + penalty;

            // Calculamos el coste en la moneda del jugador
            let requiredAmountInPlayerCurrency = requirementInRoomCurrency;
            if (currentUser.currency && betCurrency !== currentUser.currency) {
                 if (clientExchangeRates[currentUser.currency] && clientExchangeRates[currentUser.currency][betCurrency]) {
                    requiredAmountInPlayerCurrency = requirementInRoomCurrency / clientExchangeRates[currentUser.currency][betCurrency];
                }
            }
            
            const hasEnoughCredits = (currentUser.credits ?? 0) >= requiredAmountInPlayerCurrency;

            // --- INICIO DE LA CORRECCIÓN DEFINITIVA ---
            if (isFull) {
                btnEnter.disabled = true;
                btnEnter.title = 'Mesa llena.';
            } else {
                btnEnter.disabled = false;

                // Asignamos una única y nueva función onclick que valida todo en el momento.
                btnEnter.onclick = () => {
                    // 1. Obtenemos los datos más frescos en el instante del clic.
                    const userCreditsNow = currentUser.credits ?? 0;
                    const userCurrencyNow = currentUser.currency || 'USD';

                    const bet = parseInt(roomData.settings?.bet || 0);
                    const penalty = parseInt(roomData.settings?.penalty || 0);
                    const betCurrency = roomData.settings?.betCurrency || 'USD';

                    const requirementInRoomCurrency = bet + penalty;
                    let requiredInUserCurrency = requirementInRoomCurrency;

                    // 2. Realizamos la conversión de moneda.
                    if (userCurrencyNow !== betCurrency && clientExchangeRates) {
                         if (clientExchangeRates[betCurrency] && clientExchangeRates[betCurrency][userCurrencyNow]) {
                            requiredInUserCurrency = requirementInRoomCurrency * clientExchangeRates[betCurrency][userCurrencyNow];
                        } else if (clientExchangeRates[userCurrencyNow] && clientExchangeRates[userCurrencyNow][betCurrency]) {
                            requiredInUserCurrency = requirementInRoomCurrency / clientExchangeRates[userCurrencyNow][betCurrency];
                        }
                    }

                    // 3. Comparamos los créditos del usuario con el requisito.
                    console.log(`VALIDANDO: Créditos=${userCreditsNow} ${userCurrencyNow} vs Requerido=${requiredInUserCurrency.toFixed(2)} ${userCurrencyNow}`);

                    if (userCreditsNow >= requiredInUserCurrency) {
                        // Si tiene créditos, se une a la mesa.
                        handleJoinRoom(roomData.roomId);
                    } else {
                        // Si NO tiene créditos, llamamos a nuestra nueva función de modal.
                        const missingAmount = requiredInUserCurrency - userCreditsNow;

                        const friendlyRequired = `${requiredInUserCurrency.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${userCurrencyNow}`;
                        const friendlyMissing = `${missingAmount.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${userCurrencyNow}`;

                        showInsufficientFundsModal(friendlyRequired, friendlyMissing);
                    }
                };
            }

            if (isEffectivelyPlaying && isFull) {
                 btnEnter.title = 'La mesa está llena.';
            }

            actionsContainer.appendChild(btnEnter);
            // --- FIN DE LA CORRECCIÓN DEFINITIVA ---
            
            roomsOverviewEl.appendChild(div);

        } catch (error) {
            console.error(`ERROR al renderizar la mesa:`, error, roomData);
        }
    });
}
    
    // ▼▼▼ REEMPLAZA TU FUNCIÓN sendChat ENTERA CON ESTA ▼▼▼
    function sendChat(text) {
        if (!text) return;

        // Obtenemos el nombre del usuario actual de la variable global
        const senderName = currentUser.username || 'Invitado';

        // Enviamos el mensaje al servidor en lugar de a localStorage
        socket.emit('sendLobbyChat', { text: text, sender: senderName });

        // Limpiamos el input localmente
        chatInput.value = '';
    }
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲

    // ▼▼▼ REEMPLAZA TU FUNCIÓN renderGlobalChat ENTERA CON ESTAS DOS FUNCIONES ▼▼▼

    // Función 1: Añade un solo mensaje al DOM
    function addLobbyChatMessage(msg) {
        const m = document.createElement('div');
        m.style.marginBottom = '6px';

        const who = document.createElement('div');
        who.style.fontSize = '12px';
        who.style.color = '#6D2932';
        who.style.textDecoration = 'underline'; // <-- LÍNEA AÑADIDA
        who.textContent = msg.from;

        const txt = document.createElement('div');
        txt.textContent = msg.text;

        const ts = document.createElement('div');
        ts.style.fontSize = '11px';
        ts.style.color = '#888';
        ts.textContent = new Date(msg.ts).toLocaleTimeString();

        m.appendChild(who);
        m.appendChild(txt);
        m.appendChild(ts);

        chatEl.appendChild(m);
        chatEl.scrollTop = chatEl.scrollHeight; // Auto-scroll
    }

    // Función 2: Renderiza un array completo de mensajes (para el historial)
    function renderLobbyChat(messages = []) {
        chatEl.innerHTML = ''; // Limpiamos el chat
        if (messages.length === 0) {
            // ▼▼▼ BLOQUE MODIFICADO ▼▼▼
            const welcomeDiv = document.createElement('div');
            welcomeDiv.style.fontStyle = 'italic';
            welcomeDiv.style.color = '#888';
            welcomeDiv.style.textAlign = 'center';
            welcomeDiv.style.padding = '10px 0';
            welcomeDiv.textContent = '¡Bienvenido al lobby de LA 51! Sé respetuoso y disfruta del juego.';
            chatEl.appendChild(welcomeDiv);
            // ▲▲▲ FIN DEL BLOQUE ▲▲▲
        } else {
            messages.forEach(msg => addLobbyChatMessage(msg));
        }
    }
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
    
// REEMPLAZA LA FUNCIÓN showRoomsOverview ENTERA CON ESTO
function showRoomsOverview() {
    if(roomsOverviewEl) roomsOverviewEl.style.display='grid';
    renderGlobalChat();
}

    function showLoginModal() {
        loginError.style.display = 'none';
        loginUsernameInput.value = ''; loginPasswordInput.value = '';
        loginModal.style.display = 'flex';
    }
    
    function showRegisterModal() {
        registerError.style.display = 'none'; registerSuccess.style.display = 'none';
        registerNameInput.value = ''; registerCountrySelect.value = ''; registerWhatsAppInput.value = '';
        registerPasswordInput.value = ''; registerConfirmPasswordInput.value = '';
        selectedAvatar = null; avatarPreviewContainer.style.display = 'none';
        populateAvatarGallery();
        loginModal.style.display = 'none'; registerModal.style.display = 'flex';
    }


    function doLogin() {
        const username = loginUsernameInput.value.trim();
        const password = loginPasswordInput.value.trim();
        loginError.style.display = 'none';

        if (!username || !password) {
            loginError.textContent = 'Por favor, ingresa nombre y contraseña.';
            loginError.style.display = 'block';
            return;
        }

        fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                const user = data.user;
                
                socket.connect(); 
                socket.emit('userLoggedIn', { username: user.name, currency: user.currency });

                // Guardar datos en la variable global para la sesión
                currentUser = {
                    username: user.name,
                    userAvatar: user.avatar,
                    userId: 'user_' + user.name.toLowerCase(),
                };
                
                // ▼▼▼ REEMPLAZA localStorage por sessionStorage ▼▼▼
                sessionStorage.setItem('username', user.name);
                sessionStorage.setItem('userAvatar', user.avatar);
                sessionStorage.setItem('userId', 'user_' + user.name.toLowerCase());
                sessionStorage.setItem('userCurrency', user.currency);

                // Guardar en sessionStorage para "recordar" el auto-login
                sessionStorage.setItem('ludo_username', user.name);
                sessionStorage.setItem('ludo_password', password); // ¡Solo para dev local!
                // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
                
                loginModal.style.display = 'none';
                document.getElementById('user-name').textContent = user.name;
                userAvatarEl.src = user.avatar;
                
                body.classList.add('is-logged-in');
                lobbyOverlay.style.display = 'flex';

                // ▼▼▼ AÑADE ESTA LÍNEA AQUÍ ▼▼▼
                showPwaInstallModal(); 
                // ▲▲▲ FIN DE LA LÍNEA A AÑADIR ▲▲▲

                setTimeout(scaleAndCenterLobby, 0);
                window.addEventListener('resize', scaleAndCenterLobby);

            } else {
                loginError.textContent = data.message;
                loginError.style.display = 'block';
            }
        })
        .catch(err => {
            console.error('Error de red en el login:', err);
            loginError.textContent = 'Error de conexión. Inténtalo de nuevo.';
            loginError.style.display = 'block';
        });
    }

    function doRegister() {
        registerError.style.display = 'none';
        registerSuccess.style.display = 'none';

        const name = registerNameInput.value.trim();
        const country = registerCountrySelect.value;
        const whatsapp = registerWhatsAppInput.value.trim();
        const password = registerPasswordInput.value;
        const confirmPassword = registerConfirmPasswordInput.value;
        const currency = document.getElementById('register-currency').value;

        if (!name || !country || !whatsapp || !password || !currency) {
            registerError.textContent = 'Por favor, completa todos los campos.';
            registerError.style.display = 'block';
            return;
        }
        if (password !== confirmPassword) {
            registerError.textContent = 'Las contraseñas no coinciden.';
            registerError.style.display = 'block';
            return;
        }
        if (!selectedAvatar) {
            registerError.textContent = 'Por favor, selecciona un avatar.';
            registerError.style.display = 'block';
            return;
        }

        fetch('/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, country, whatsapp, password, avatar: selectedAvatar, currency })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                registerSuccess.textContent = data.message + ' Serás redirigido al login.';
                registerSuccess.style.display = 'block';
                setTimeout(() => {
                    registerModal.style.display = 'none';
                    showLoginModal();
                    loginUsernameInput.value = name; // Autocompletar el nombre
                }, 2500);
            } else {
                registerError.textContent = data.message;
                registerError.style.display = 'block';
            }
        })
        .catch(err => {
            console.error('Error de red en el registro:', err);
            registerError.textContent = 'Error de conexión. Inténtalo de nuevo.';
            registerError.style.display = 'block';
        });
    }

    btnLogin.addEventListener('click', doLogin);
    btnRegister.addEventListener('click', showRegisterModal);
    btnRegisterSubmit.addEventListener('click', doRegister);
    btnRegisterBack.addEventListener('click', () => { registerModal.style.display = 'none'; showLoginModal(); });

    function initCountries() {
        countries.forEach(c => {
            const option = document.createElement('option');
            option.value = c.code; option.textContent = `${c.name} (${c.phone})`;
            registerCountrySelect.appendChild(option);
        });
        registerCountrySelect.addEventListener('change', () => {
            const selected = countries.find(c => c.code === registerCountrySelect.value);
            currentPhonePrefix = selected ? selected.phone : "";
            registerWhatsAppInput.value = currentPhonePrefix ? currentPhonePrefix + " " : "";
        });
        registerWhatsAppInput.addEventListener('input', () => { if (!registerWhatsAppInput.value.startsWith(currentPhonePrefix)) { registerWhatsAppInput.value = currentPhonePrefix + " "; } });
        registerWhatsAppInput.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && registerWhatsAppInput.selectionStart <= currentPhonePrefix.length + 1) e.preventDefault(); });
    }

    function populateAvatarGallery() {
        avatarGallery.innerHTML = '';
        const uploadOpt = document.createElement('div');
        uploadOpt.className = 'avatar-item'; uploadOpt.textContent = 'Subir Foto';
        uploadOpt.onclick = () => registerAvatarUpload.click();
        avatarGallery.appendChild(uploadOpt);
        defaultAvatars.forEach(url => {
            const item = document.createElement('div'); item.className = 'avatar-item';
            const img = document.createElement('img'); img.src = url;
            item.appendChild(img);
            item.addEventListener('click', () => {
                const current = avatarGallery.querySelector('.selected');
                if (current) current.classList.remove('selected');
                item.classList.add('selected');
                selectedAvatar = url;
                avatarPreview.src = url; avatarPreviewContainer.style.display = 'block';
            });
            avatarGallery.appendChild(item);
        });
    }

    let cropperState = { isDragging: false, startX: 0, startY: 0, wrapperX: 0, wrapperY: 0, scale: 1 };
    function openCropModal(imageDataUrl, callback) { // <-- Añade 'callback'
        onCropCompleteCallback = callback; // <-- AÑADE ESTA LÍNEA
        cropImagePreview.onload = () => {
            avatarCropModal.style.display = 'flex';
            cropperState = { isDragging: false, startX: 0, startY: 0, wrapperX: 0, wrapperY: 0, scale: 1 };
            zoomSlider.value = 100;
            const img = cropImagePreview, wrapper = cropImageWrapper, container = cropContainer;
            const containerSize = container.offsetWidth;
            let initialWidth, initialHeight;
            if (img.naturalWidth > img.naturalHeight) {
                initialHeight = containerSize; initialWidth = (img.naturalWidth / img.naturalHeight) * containerSize;
                cropperState.wrapperY = 0; cropperState.wrapperX = -(initialWidth - containerSize) / 2;
            } else {
                initialWidth = containerSize; initialHeight = (img.naturalHeight / img.naturalWidth) * containerSize;
                cropperState.wrapperX = 0; cropperState.wrapperY = -(initialHeight - containerSize) / 2;
            }
            wrapper.style.width = `${initialWidth}px`; wrapper.style.height = `${initialHeight}px`;
            wrapper.style.left = `${cropperState.wrapperX}px`; wrapper.style.top = `${cropperState.wrapperY}px`;
            img.style.transform = `scale(1)`;
        };
        cropImagePreview.src = imageDataUrl;
    }
    function closeCropModal() { avatarCropModal.style.display = 'none'; cropImagePreview.src = ''; registerAvatarUpload.value = ''; }
    function saveCrop() {
        const img = cropImagePreview, wrapper = cropImageWrapper, container = cropContainer, scale = cropperState.scale, containerSize = container.offsetWidth;
        const canvas = document.createElement('canvas'); canvas.width = containerSize; canvas.height = containerSize; const ctx = canvas.getContext('2d');
        ctx.beginPath(); ctx.arc(containerSize / 2, containerSize / 2, containerSize / 2, 0, Math.PI * 2, true); ctx.closePath(); ctx.clip();
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, containerSize, containerSize);
        const wrapperWidth = wrapper.offsetWidth, wrapperHeight = wrapper.offsetHeight;
        const scaledImgXInWrapper = (wrapperWidth - wrapperWidth * scale) / 2, scaledImgYInWrapper = (wrapperHeight - wrapperHeight * scale) / 2;
        const finalImgX = cropperState.wrapperX + scaledImgXInWrapper, finalImgY = cropperState.wrapperY + scaledImgYInWrapper;
        const finalImgWidth = wrapperWidth * scale, finalImgHeight = wrapperHeight * scale;
        ctx.drawImage(img, finalImgX, finalImgY, finalImgWidth, finalImgHeight);
        const dataUrl = canvas.toDataURL('image/png');

        // ▼▼▼ REEMPLAZA LAS LÍNEAS FINALES CON ESTE BLOQUE ▼▼▼
        if (typeof onCropCompleteCallback === 'function') {
            onCropCompleteCallback(dataUrl); // Ejecutamos la acción guardada
        }
        onCropCompleteCallback = null; // Limpiamos la acción para futuros usos
        closeCropModal();
        // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
    }
    cropContainer.addEventListener('mousedown', (e) => { e.preventDefault(); cropperState.isDragging = true; cropperState.startX = e.clientX - cropperState.wrapperX; cropperState.startY = e.clientY - cropperState.wrapperY; });
    window.addEventListener('mousemove', (e) => { if (!cropperState.isDragging || avatarCropModal.style.display !== 'flex') return; e.preventDefault(); cropperState.wrapperX = e.clientX - cropperState.startX; cropperState.wrapperY = e.clientY - cropperState.startY; cropImageWrapper.style.left = `${cropperState.wrapperX}px`; cropImageWrapper.style.top = `${cropperState.wrapperY}px`; });
    window.addEventListener('mouseup', (e) => { if (!cropperState.isDragging) return; cropperState.isDragging = false; });
    cropContainer.addEventListener('touchstart', (e) => { const touch = e.touches[0]; cropperState.isDragging = true; cropperState.startX = touch.clientX - cropperState.wrapperX; cropperState.startY = touch.clientY - cropperState.wrapperY; }, { passive: true });
    window.addEventListener('touchmove', (e) => { if (!cropperState.isDragging || avatarCropModal.style.display !== 'flex') return; e.preventDefault(); const touch = e.touches[0]; cropperState.wrapperX = touch.clientX - cropperState.startX; cropperState.wrapperY = touch.clientY - cropperState.startY; cropImageWrapper.style.left = `${cropperState.wrapperX}px`; cropImageWrapper.style.top = `${cropperState.wrapperY}px`; }, { passive: false });
    window.addEventListener('touchend', (e) => { if (!cropperState.isDragging) return; cropperState.isDragging = false; });
    zoomSlider.addEventListener('input', (e) => { cropperState.scale = e.target.value / 100; cropImagePreview.style.transform = `scale(${cropperState.scale})`; });
    btnSaveCrop.addEventListener('click', saveCrop);
    btnCancelCrop.addEventListener('click', closeCropModal);
    // ▼▼▼ REEMPLAZA EL LISTENER DEL registerAvatarUpload CON ESTE ▼▼▼
    registerAvatarUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(evt) {
                // Llamamos al modal y le pasamos la acción específica para el registro
                openCropModal(evt.target.result, (croppedDataUrl) => {
                    selectedAvatar = croppedDataUrl;
                    avatarPreview.src = croppedDataUrl;
                    avatarPreviewContainer.style.display = 'block';
                    const current = avatarGallery.querySelector('.selected');
                    if (current) current.classList.remove('selected');
                    // Asumimos que el primer item es la opción de 'Subir Foto'
                    avatarGallery.firstChild.classList.add('selected');
                });
            };
            reader.readAsDataURL(file);
        }
    });
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
    
    (function init() {
        console.log('--- INICIANDO VERSIÓN CON LOGIN EN SERVIDOR ---');
        initCountries();
        
        // ▼▼▼ BLOQUE DE REANUDACIÓN DE SESIÓN MODIFICADO ▼▼▼
        
        // ▼▼▼ REEMPLAZA localStorage por sessionStorage ▼▼▼
        // 1. Buscar una sesión activa en sessionStorage
        const sessionUsername = sessionStorage.getItem('username');
        const sessionCurrency = sessionStorage.getItem('userCurrency');

        if (sessionUsername && sessionCurrency) {
            // 2. El usuario tiene una sesión guardada, reconectar directamente.
            console.log('Reconectando sesión activa para:', sessionUsername);
            
            // 3. Conectar el socket
            socket.connect(); 
            
            // 4. Informar al servidor (el servidor responderá con 'userStateUpdated')
            socket.emit('userLoggedIn', { username: sessionUsername, currency: sessionCurrency });

            // 5. Actualizar la UI localmente (esto es lo que hace 'doLogin' al final)
            const sessionAvatar = sessionStorage.getItem('userAvatar');
            const sessionUserId = sessionStorage.getItem('userId');
        // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲

            // Sincronizar la variable global
            currentUser = {
                username: sessionUsername,
                userAvatar: sessionAvatar,
                userId: sessionUserId,
                // Los créditos se actualizarán automáticamente via 'userStateUpdated'
            };

            // Actualizar la UI del lobby
            document.getElementById('user-name').textContent = sessionUsername;
            userAvatarEl.src = sessionAvatar;
            
            body.classList.add('is-logged-in');
            lobbyOverlay.style.display = 'flex';
            
            // Mostrar el modal de PWA si es la primera vez
            showPwaInstallModal(); 
            
            // Re-escalar el lobby
            setTimeout(scaleAndCenterLobby, 0);
            window.addEventListener('resize', scaleAndCenterLobby);

        } else {
            // 6. No hay sesión guardada, mostramos el login modal
            console.log('No se encontró sesión, mostrando modal de login.');
            body.classList.remove('is-logged-in');
            lobbyOverlay.style.display = 'none';
            showLoginModal();
        }
        // ▲▲▲ FIN DEL BLOQUE MODIFICADO ▲▲▲
        
        // ▼▼▼ INICIO DEL BLOQUE DE CÓDIGO PARA CAMBIAR CONTRASEÑA ▼▼▼
        console.log('TEST: JavaScript actualizado - Modal cambiar contraseña');
        const btnChangePassword = document.getElementById('btn-change-password');
        const changePasswordModal = document.getElementById('change-password-modal');

        if (btnChangePassword && changePasswordModal) {
            const currentPassInput = document.getElementById('current-password');
            const newPassInput = document.getElementById('new-password');
            const confirmNewPassInput = document.getElementById('confirm-new-password');
            const errorDiv = document.getElementById('change-password-error');
            const successDiv = document.getElementById('change-password-success');
            const btnConfirm = document.getElementById('btn-confirm-change-password');
            const btnCancel = document.getElementById('btn-cancel-change-password');

            // Función para abrir el modal y resetearlo
            const openChangePasswordModal = () => {
                currentPassInput.value = '';
                newPassInput.value = '';
                confirmNewPassInput.value = '';
                errorDiv.style.display = 'none';
                successDiv.style.display = 'none';
                btnConfirm.disabled = false;
                changePasswordModal.style.display = 'flex';
            };

            // Función para cerrar el modal
            const closeChangePasswordModal = () => {
                changePasswordModal.style.display = 'none';
            };

            // Función para enviar los datos al servidor
            const submitPasswordChange = () => {
                errorDiv.style.display = 'none';
                successDiv.style.display = 'none';

                const currentPassword = currentPassInput.value;
                const newPassword = newPassInput.value;
                const confirmNewPassword = confirmNewPassInput.value;

                if (!currentPassword || !newPassword) {
                    errorDiv.textContent = 'Todos los campos son obligatorios.';
                    errorDiv.style.display = 'block';
                    return;
                }
                if (newPassword.length < 4) {
                    errorDiv.textContent = 'La nueva contraseña debe tener al menos 4 caracteres.';
                    errorDiv.style.display = 'block';
                    return;
                }
                if (newPassword !== confirmNewPassword) {
                    errorDiv.textContent = 'Las nuevas contraseñas no coinciden.';
                    errorDiv.style.display = 'block';
                    return;
                }

                btnConfirm.disabled = true;
                btnConfirm.textContent = 'Guardando...';

                // Usamos la variable global 'currentUser' para obtener el nombre de usuario
                const username = currentUser.username;

                socket.emit('user:changePassword', { username, currentPassword, newPassword });
            };

            // Asignar eventos a los botones
            btnChangePassword.addEventListener('click', openChangePasswordModal);
            btnCancel.addEventListener('click', closeChangePasswordModal);
            btnConfirm.addEventListener('click', submitPasswordChange);

            // Listener para la respuesta del servidor
            socket.on('user:changePasswordResponse', (response) => {
                btnConfirm.disabled = false;
                btnConfirm.textContent = 'Guardar Cambios';

                if (response.success) {
                    successDiv.textContent = response.message;
                    successDiv.style.display = 'block';
                    setTimeout(closeChangePasswordModal, 2500); // Cierra el modal tras el éxito
                } else {
                    errorDiv.textContent = response.message;
                    errorDiv.style.display = 'block';
                }
            });
        }
        // ▲▲▲ FIN DEL BLOQUE DE CÓDIGO ▲▲▲
    })();
})();
// --- FIN: SCRIPT DEL LOBBY ---



// Variable global para controlar el estado del sonido
let isMuted = false;

/**
 * Cambia el estado de silencio, actualiza el icono y guarda la preferencia.
 */
function toggleMute() {
    isMuted = !isMuted; // Invierte el estado (true -> false, false -> true)
    localStorage.setItem('la51_sound_muted', isMuted); // Guarda la preferencia
    updateSoundButtonUI();
}

/**
 * Actualiza la apariencia del botón según el estado de 'isMuted'.
 */
function updateSoundButtonUI() {
    const soundButton = document.getElementById('btn-toggle-sound');
    if (soundButton) {
        if (isMuted) {
            soundButton.textContent = '🔇'; // Icono de silenciado
            soundButton.title = 'Activar Sonidos';
            soundButton.classList.add('muted');
        } else {
            soundButton.textContent = '🔊'; // Icono de sonido activo
            soundButton.title = 'Silenciar Sonidos';
            soundButton.classList.remove('muted');
        }
    }
}

// Lógica de inicialización que se ejecuta cuando la página carga
document.addEventListener('DOMContentLoaded', () => {
    const soundButton = document.getElementById('btn-toggle-sound');
    if (soundButton) {
        // 1. Cargar la preferencia guardada del usuario
        const savedMutePreference = localStorage.getItem('la51_sound_muted') === 'true';
        isMuted = savedMutePreference;

        // 2. Actualizar el botón para que refleje el estado inicial
        updateSoundButtonUI();

        // 3. Asignar la función de 'toggle' al clic del botón
        soundButton.addEventListener('click', toggleMute);
    }
});

// ▲▲▲ FIN DEL BLOQUE A AÑADIR ▲▲▲

// ▼▼▼ AÑADE ESTE BLOQUE COMPLETO AL FINAL DE game.js ▼▼▼

/**
 * Configura el registro del Service Worker y el sistema de notificación de actualizaciones.
 */
// ▼▼▼ COMENTADO: PWA UPDATE NOTIFICATIONS ▼▼▼
/*
function setupPwaUpdateNotifications() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').then(registration => {
            console.log('SW registrado exitosamente:', registration.scope);

            // 1. Escuchamos si se encuentra una nueva versión del SW
            registration.addEventListener('updatefound', () => {
                console.log('Nueva versión del Service Worker encontrada.');
                const newWorker = registration.installing;

                // 2. Esperamos a que el nuevo SW termine de instalarse
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        // 3. El nuevo SW está instalado y "en espera". ¡Es hora de notificar al usuario!
                        const notification = document.getElementById('update-notification');
                        const reloadButton = document.getElementById('btn-reload-update');

                        if (notification && reloadButton) {
                            notification.style.display = 'flex'; // Mostramos el aviso

                            // 4. Le decimos al nuevo SW que se active cuando el usuario haga clic
                            reloadButton.addEventListener('click', () => {
                                newWorker.postMessage({ type: 'SKIP_WAITING' });
                            });
                        }
                    }
                });
            });
        }).catch(error => {
            console.log('Error al registrar SW:', error);
        });

        // 5. Recargamos la página una vez que el nuevo SW toma el control
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            console.log('Nuevo Service Worker activado. Recargando página...');
            window.location.reload();
        });
    }
}

// Ejecutamos la configuración cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', setupPwaUpdateNotifications);
*/
// ▲▲▲ FIN DEL BLOQUE COMENTADO ▲▲▲

// ▲▲▲ FIN DEL BLOQUE A AÑADIR ▲▲▲// Cache bust: Tue Oct  7 11:46:02 WEST 2025