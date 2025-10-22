// server.js (Ludo Game - In-Memory Version) - v3.0

const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');

const app = express();
app.use(express.json());

// Middleware de logging para debug
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", 
  }
});

const PORT = process.env.PORT || 3000;

console.log('🎮 Servidor Ludo iniciado en modo IN-MEMORY (sin base de datos)');
console.log('⚠️  ADVERTENCIA: Todos los datos se perderán al reiniciar el servidor');

// Función para manejar cuando el host deja la sala
function handleHostLeaving(room, leavingPlayerId, io) {
    if (room && room.hostId === leavingPlayerId) {
        const newHost = room.seats.find(s => s && s.playerId !== leavingPlayerId);

        if (newHost) {
            room.hostId = newHost.playerId;
            console.log(`Anfitrión ${leavingPlayerId} ha salido. Nuevo anfitrión: ${newHost.playerName}.`);

            io.to(room.roomId).emit('newHostAssigned', {
                hostName: newHost.playerName,
                hostId: newHost.playerId
            });
        }
    }
}

// Función para verificar y limpiar salas vacías
function checkAndCleanRoom(roomId, io) {
    const room = rooms[roomId];
    if (!room) {
        broadcastRoomListUpdate(io);
        return;
    }

    const playersInSeats = room.seats.filter(s => s !== null).length;

    // ▼▼▼ BLOQUE MODIFICADO ▼▼▼
    if (playersInSeats === 0) {
        console.log(`Mesa ${roomId} está completamente vacía. Marcando para eliminación en 5s...`);
        // Iniciar temporizador si no existe ya uno
        if (!room._cleanupScheduled) {
            room._cleanupScheduled = true; // Marcador booleano, no el timer
            setTimeout(() => {
                // Volver a comprobar por si acaso
                if (rooms[roomId] && rooms[roomId].seats.filter(s => s !== null).length === 0) {
                    console.log(`Eliminando mesa vacía ${roomId} después del temporizador.`);
                    delete rooms[roomId];
                    broadcastRoomListUpdate(io); // Actualizar lista AHORA
                }
            }, 5000); // 5 segundos de gracia
        }
    } else if (room._cleanupScheduled) {
        // Si hay jugadores pero el timer está programado
        console.log(`Cancelando eliminación de ${roomId}, la sala ya no está vacía.`);
        delete room._cleanupScheduled;
    }

    // Actualizar la lista de salas en cualquier caso
    broadcastRoomListUpdate(io);
    // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
}

// Función para actualizar lista de usuarios
function broadcastUserListUpdate(io) {
    const userList = Object.values(connectedUsers);
    io.emit('updateUserList', userList);
    console.log(`[User List] Transmitiendo lista actualizada de ${userList.length} usuarios.`);
}

// Función para obtener información sanitizada de la sala (sin datos sensibles)
function getSanitizedRoomForClient(room) {
    if (!room) return null;

    const sanitizedRoom = {
        roomId: room.roomId,
        hostId: room.hostId,
        settings: room.settings,
        seats: room.seats,
        state: room.state,
        spectators: room.spectators || []
    };
    
    return sanitizedRoom;
}

// Función para generar ID de sala
function generateRoomId() {
  return `room-${Math.random().toString(36).slice(2, 10)}`;
}

// Estado del servidor
let rooms = {}; // Estado de las mesas se mantiene en memoria
let connectedUsers = {}; // Objeto para rastrear usuarios activos
let lobbyChatHistory = [];
const LOBBY_CHAT_HISTORY_LIMIT = 50;
let users = {
    // Usuarios de prueba precargados
    'a': {
        username: 'a',
        password_hash: 'a',
        credits: 1000.00,
        currency: 'USD',
        avatar_url: 'https://i.pravatar.cc/150?img=1',
        country: 'ES',
        whatsapp: '+34666666666',
        created_at: new Date().toISOString()
    },
    'b': {
        username: 'b',
        password_hash: 'b',
        credits: 1000.00,
        currency: 'USD',
        avatar_url: 'https://i.pravatar.cc/150?img=2',
        country: 'ES',
        whatsapp: '+34777777777',
        created_at: new Date().toISOString()
    },
    'c': {
        username: 'c',
        password_hash: 'c',
        credits: 1000.00,
        currency: 'USD',
        avatar_url: 'https://i.pravatar.cc/150?img=3',
        country: 'ES',
        whatsapp: '+34888888888',
        created_at: new Date().toISOString()
    },
    'd': {
        username: 'd',
        password_hash: 'd',
        credits: 1000.00,
        currency: 'USD',
        avatar_url: 'https://i.pravatar.cc/150?img=4',
        country: 'ES',
        whatsapp: '+34999999999',
        created_at: new Date().toISOString()
    }
}; // Datos de usuarios en memoria

let exchangeRates = {
    'EUR': { 'USD': 1.05, 'COP': 4500 },
    'USD': { 'EUR': 1 / 1.05, 'COP': 4500 },
    'COP': { 'EUR': 1 / 4500, 'USD': 1 / 4500 }
};
let commissionLog = [];

// Función para convertir moneda
function convertCurrency(amount, fromCurrency, toCurrency, rates) {
    if (fromCurrency === toCurrency) {
        return amount;
    }
    if (rates[fromCurrency] && rates[fromCurrency][toCurrency]) {
        return amount * rates[fromCurrency][toCurrency];
    }
    if (rates[toCurrency] && rates[toCurrency][fromCurrency]) {
         return amount / rates[toCurrency][fromCurrency];
    }
    return amount; 
}

// Función para actualizar lista de salas
function broadcastRoomListUpdate(io) {
    io.emit('updateRoomList', Object.values(rooms));
    console.log('[Broadcast] Se ha actualizado la lista de mesas para todos los clientes.');
}

// Función para manejar la salida de un jugador
async function handlePlayerDeparture(roomId, leavingPlayerId, io) {
    const room = rooms[roomId];

    if (!room) return;

    console.log(`Gestionando salida del jugador ${leavingPlayerId} de la sala ${roomId}.`);

    if (room.spectators) {
        room.spectators = room.spectators.filter(s => s.id !== leavingPlayerId);
    }

    const seatIndex = room.seats.findIndex(s => s && s.playerId === leavingPlayerId);
    if (seatIndex === -1) {
        io.to(roomId).emit('spectatorListUpdated', { spectators: room.spectators });
        checkAndCleanRoom(roomId, io);
        return;
    }
    
    const leavingPlayerSeat = { ...room.seats[seatIndex] };
    const playerName = leavingPlayerSeat.playerName;

    // ▼▼▼ BLOQUE MODIFICADO ▼▼▼
    // Si el juego está en espera, no borramos al jugador, solo su ID de socket
    // para que pueda reconectarse.
    if (room.state === 'waiting') {
        console.log(`[${roomId}] Jugador ${playerName} (asiento ${seatIndex}) se desconectó en espera. Guardando asiento.`);
        room.seats[seatIndex].playerId = null; // Borra solo el socketId
    } else {
        // Si el juego está en curso, se elimina al jugador (lógica de multa)
        console.log(`[${roomId}] Jugador ${playerName} (asiento ${seatIndex}) se desconectó durante el juego.`);
        room.seats[seatIndex] = null; // Borra todo el asiento
    }
    // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲

    // Si el juego está en curso, aplicar penalización si está configurada
    if (room.state === 'playing' && leavingPlayerSeat.status !== 'waiting') {
        console.log(`Jugador activo ${playerName} ha abandonado durante el juego.`);

        io.to(roomId).emit('playerEliminated', {
            playerId: leavingPlayerId,
            playerName: playerName,
            reason: `${playerName} ha abandonado la partida.`
        });

        // Aplicar penalización si existe
        if (leavingPlayerSeat && leavingPlayerSeat.userId) {
            const penalty = room.settings.penalty || 0;
            const playerInfo = users[leavingPlayerSeat.userId];
            if (penalty > 0 && playerInfo) {
                const penaltyInPlayerCurrency = convertCurrency(penalty, room.settings.betCurrency, playerInfo.currency, exchangeRates);
                playerInfo.credits -= penaltyInPlayerCurrency;
                io.to(leavingPlayerId).emit('userStateUpdated', playerInfo);
            }
        }
    } else {
        console.log(`Jugador ${playerName} ha salido mientras esperaba. No se aplica multa.`);
        io.to(roomId).emit('playerAbandoned', {
            message: `${playerName} ha abandonado la mesa.`
        });
    }
    
    handleHostLeaving(room, leavingPlayerId, io);
    io.to(roomId).emit('playerLeft', getSanitizedRoomForClient(room));
    checkAndCleanRoom(roomId, io);
}

// ▼▼▼ AÑADE ESTE BLOQUE COMPLETO ▼▼▼
/**
 * Mapeo de los "puentes" en el tablero central.
 * La casilla 'key' es seguida por la casilla 'value'.
 */
const boardJumps = {
    7: 8,   // Puente Amarillo (Entrada)
    9: 10,  // Puente Amarillo (Salida)
    24: 25, // Puente Azul (Entrada)
    26: 27, // Puente Azul (Salida)
    41: 42, // Puente Rojo (Entrada)
    43: 44, // Puente Rojo (Salida)
    58: 59, // Puente Verde (Entrada)
    60: 61  // Puente Verde (Salida)
};
// ▲▲▲ FIN DEL BLOQUE A AÑADIR ▲▲▲

// ▼▼▼ AÑADE ESTA NUEVA FUNCIÓN ▼▼▼
/**
 * Pasa el turno al siguiente jugador activo en la sala.
 * @param {object} room - El objeto de la sala.
 * @param {Server} io - La instancia de Socket.IO.
 */
function passTurn(room, io) {
    if (!room || room.state !== 'playing' || !room.gameState || !room.gameState.turn) {
        return; // No se puede pasar el turno si el juego no está activo
    }

    const currentTurnIndex = room.gameState.turn.playerIndex; // Asiento del jugador actual (ej: 2)
    const seats = room.seats;
    const numPlayers = seats.filter(s => s !== null).length;

    if (numPlayers < 2) {
        console.log(`[${room.roomId}] No se puede pasar el turno, solo hay ${numPlayers} jugador(es).`);
        return;
    }

    // 1. Definir el orden de turnos OFICIAL
    const TURN_ORDER = ['yellow', 'blue', 'red', 'green'];

    // 2. Encontrar el color del jugador actual
    const currentColor = seats[currentTurnIndex].color;

    // 3. Encontrar el índice del color actual en el orden de turnos
    const currentTurnOrderIndex = TURN_ORDER.indexOf(currentColor);

    let nextPlayerIndex = -1;
    let nextPlayer = null;

    // 4. Buscar al siguiente jugador en el orden de turnos que ESTÉ SENTADO
    for (let i = 1; i <= 4; i++) {
        let nextTurnOrderIndex = (currentTurnOrderIndex + i) % 4;
        let nextColor = TURN_ORDER[nextTurnOrderIndex];

        // Buscar el asiento (seatIndex) que tenga ese color y esté ocupado
        let foundSeatIndex = seats.findIndex(s => s && s.color === nextColor);

        if (foundSeatIndex !== -1) {
            // ¡Encontrado! Este es el siguiente jugador
            nextPlayerIndex = foundSeatIndex;
            nextPlayer = seats[foundSeatIndex];
            break; // Salir del bucle
        }
        // Si no se encuentra (foundSeatIndex === -1), el bucle continúa
        // (esto omite automáticamente a los jugadores que no están)
    }

    if (nextPlayerIndex === -1 || nextPlayer === null) {
        // Esto solo debería pasar si el jugador actual es el único que queda
        console.warn(`[${room.roomId}] No se pudo encontrar un siguiente jugador (¿Solo queda 1?)`);
        return;
    }

    // 5. Actualiza el estado del turno en el servidor
    room.gameState.turn.playerIndex = nextPlayerIndex;
    room.gameState.turn.canRoll = true;
    room.gameState.turn.canRollAgain = false;
    room.gameState.turn.dice = [0, 0];
    room.gameState.turn.moves = [];
    room.gameState.turn.possibleMoves = [];
    room.gameState.turn.doublesCount = 0;
    room.gameState.turn.isMoving = false;

    console.log(`[${room.roomId}] Turno pasado de ${currentColor} (Asiento ${currentTurnIndex}) a ${nextPlayer.color} (Asiento ${nextPlayerIndex})`);

    // 6. Notifica a todos sobre el cambio de turno
    io.to(room.roomId).emit('ludoTurnChanged', {
        nextPlayerIndex: nextPlayerIndex,
        nextPlayerId: nextPlayer.playerId,
        nextPlayerName: nextPlayer.playerName,
        newGameState: room.gameState
    });
}

/**
 * Verifica si un movimiento a una posición específica resultaría en una matanza.
 * @param {number} targetPosition - La posición de destino.
 * @param {string} myColor - El color del jugador que está moviendo.
 * @param {object} pieces - El objeto gameState.pieces con todas las fichas.
 * @param {object} boardRules - El objeto gameState.board con las reglas.
 * @returns {boolean} - true si el movimiento mata a una ficha oponente.
 */
function isKillMove(targetPosition, myColor, pieces, boardRules) {
    // Obtener las casillas seguras
    const allSafeSquares = [
        ...boardRules.safe,
        ...boardRules.startSafe
    ];
    
    // Si la posición de destino es segura, no se puede matar
    if (allSafeSquares.includes(targetPosition)) {
        return false;
    }
    
    // Verificar si hay una ficha oponente en la posición de destino
    for (const color in pieces) {
        if (color === myColor) continue; // Saltar mis propias fichas
        
        const opponentPieces = pieces[color];
        for (const opponentPiece of opponentPieces) {
            if (opponentPiece.state === 'active' && opponentPiece.position === targetPosition) {
                return true; // Hay una ficha oponente que sería matada
            }
        }
    }
    
    return false; // No hay fichas oponentes en la posición de destino
}

/**
 * Calcula la ruta y la casilla final para un movimiento.
 * @param {string} color - Color de la ficha ('yellow', 'green', 'red', 'blue').
 * @param {number} currentPosition - Posición actual de la ficha (-1 si está en base).
 * @param {number} diceValue - Valor del dado a mover.
 * @param {object} boardRules - El objeto gameState.board con las reglas.
 * @returns {{ finalPosition: number | null, path: number[] }} - Objeto con la posición final (o null si es inválido) y la ruta seguida.
 */
function calculatePath(color, currentPosition, diceValue, boardRules) {
    // Si está en base, no se puede mover con esta función (se maneja aparte)
    if (currentPosition === -1) return { finalPosition: null, path: [] };

    const entryPoint = boardRules.entry[color];
    const homeStretch = boardRules.home_stretch[color];
    const goalCell = boardRules.goal[color];
    let newPosition = currentPosition;
    let pathTaken = []; // Guarda las casillas intermedias

    for (let i = 0; i < diceValue; i++) {
        let nextStepPosition;

        // ¿Está en la meta final? No se mueve.
        if (newPosition === goalCell) {
            return { finalPosition: null, path: [] }; // Ya llegó
        }
        // ¿Está en la última casilla ANTES de la meta?
        else if (homeStretch.includes(newPosition) && newPosition === homeStretch[homeStretch.length - 1]) {
             nextStepPosition = goalCell;
             // Si este NO es el último paso del dado, es un rebote
             if (i < diceValue - 1) {
                 console.log(`Rebote hacia la meta: Necesitaba ${i + 1} pasos, dio ${diceValue}`);
                 return { finalPosition: null, path: [] }; // Rebote
             }
        }
        // ¿Está en otra casilla de la zona de meta?
        else if (homeStretch.includes(newPosition)) {
            const currentIndex = homeStretch.indexOf(newPosition);
            nextStepPosition = homeStretch[currentIndex + 1];
        }
        // ▼▼▼ INICIO DE LA LÓGICA CORREGIDA ▼▼▼
        
        // 1. ¿Estamos YA en la casilla de entrada? (ej: 17, 34, 51, 68)
        else if (newPosition === entryPoint) {
            // Si es así, el siguiente paso es el inicio de la zona de meta
            nextStepPosition = homeStretch[0];
        }

        // 2. Movimiento normal en el tablero exterior
        else {
            // Calcula el siguiente paso normal
            if (newPosition === 68 && color !== 'yellow') {
                // Si la ficha NO es amarilla y llega a 68, pasa a 1
                nextStepPosition = 1; // Bucle del tablero
            }
            else if (boardJumps[newPosition]) {
                // Esta es una casilla de "salto" del SVG
                nextStepPosition = boardJumps[newPosition];
            }
            else {
                nextStepPosition = newPosition + 1; // Movimiento normal
            }
            
            // 3. ¿El nuevo paso ATERRIZA en la entrada de OTRO color?
            //    (Este 'if' es solo para el caso especial de la ficha AMARILLA
            //     que debe entrar a su meta [69] y NO seguir a 1)
            if (color === 'yellow' && nextStepPosition === 1 && newPosition === 68) {
                 // La ficha amarilla está en 68 (su entryPoint), debe ir a 69
                 nextStepPosition = homeStretch[0]; // homeStretch[0] de amarillo es 69
            }
            // Nota: El caso de aterrizar en 17, 34 o 51 se maneja
            // automáticamente en la *siguiente iteración* del bucle por la
            // comprobación 1 (else if (newPosition === entryPoint)).
        }
        // ▲▲▲ FIN DE LA LÓGICA CORREGIDA ▲▲▲

        newPosition = nextStepPosition; // Actualiza la posición para el siguiente paso
        pathTaken.push(newPosition);    // Añade la casilla al camino

        // Si llegó a la meta antes de terminar los pasos (solo posible si fue exacto)
        if (newPosition === goalCell && i === diceValue - 1) {
             break;
        }
    }

    // Devolvemos la posición final y la ruta
    return { finalPosition: newPosition, path: pathTaken };
}

/**
 * Verifica si un jugador ha ganado (todas sus fichas están en la meta).
 * @param {object} room - El objeto de la sala.
 * @param {string} playerColor - El color del jugador que acaba de mover.
 * @returns {boolean} - True si el jugador ha ganado, false si no.
 */
function checkWinCondition(room, playerColor) {
    if (!room || !room.gameState || !room.gameState.pieces[playerColor]) {
        return false;
    }

    const pieces = room.gameState.pieces[playerColor];
    const pieceCount = room.settings.pieceCount || 4; // Obtiene el total de fichas de la config
    const goalCell = room.gameState.board.goal[playerColor];
    
    let piecesInGoal = 0;
    
    pieces.forEach(piece => {
        // Verificamos si la ficha está en la meta final
        if (piece.state === 'active' && piece.position === goalCell) {
            piecesInGoal++;
        }
    });

    console.log(`[WinCheck] Jugador ${playerColor} tiene ${piecesInGoal} / ${pieceCount} fichas en la meta.`);
    
    // Compara con el total de fichas de la partida
    return piecesInGoal === pieceCount;
}

// --- SECCIÓN DE ADMINISTRACIÓN ---

const adminAuth = (req, res, next) => {
    const ADMIN_USER = "angelohh18";
    const ADMIN_PASS = "ANGELO51";

    const b64auth = (req.headers.authorization || '').split(' ')[1] || '';
    const [login, password] = Buffer.from(b64auth, 'base64').toString().split(':');

    if (login && password && login === ADMIN_USER && password === ADMIN_PASS) {
        return next();
    }

    res.set('WWW-Authenticate', 'Basic realm="401"');
    res.status(401).send('Autenticación requerida.');
};

// --- DEFINICIÓN DE RUTAS ---

// RUTA DE REGISTRO (IN-MEMORY)
app.post('/register', async (req, res) => {
    const { name, country, whatsapp, password, avatar, currency } = req.body;

    if (!name || !password || !currency) {
        return res.status(400).json({ success: false, message: 'Nombre, contraseña y moneda son obligatorios.' });
    }

    try {
        const username = name.toLowerCase();
        
        if (users[username]) {
            return res.status(409).json({ success: false, message: 'Este nombre de usuario ya está en uso.' });
        }

        // Guardamos en memoria (contraseña en texto plano para desarrollo local)
        users[username] = {
            username: username,
            password_hash: password, // SIMPLIFICADO: texto plano
            credits: 0.00,
            currency: currency,
            avatar_url: avatar,
            country: country,
            whatsapp: whatsapp,
            created_at: new Date().toISOString()
        };

        console.log('✅ Nuevo usuario registrado en memoria:', username);
        res.status(201).json({ success: true, message: 'Usuario registrado exitosamente.' });

    } catch (error) {
        console.error('❌ Error en el registro en memoria:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error interno del servidor: ' + error.message
        });
    }
});

// RUTA DE LOGIN (IN-MEMORY)
app.get('/login', (req, res) => {
    res.status(405).json({ success: false, message: 'Método no permitido. Use POST.' });
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Por favor, ingresa nombre y contraseña.' });
    }

    try {
        const user = users[username.toLowerCase()];
        
        if (!user) {
            return res.status(404).json({ success: false, message: 'Usuario no encontrado. Debes registrarte primero.' });
        }

        // Comparamos la contraseña en texto plano
        const match = (password === user.password_hash);

        if (match) {
            console.log(`✅ Login exitoso: ${username}`);
            res.status(200).json({
                success: true,
                message: 'Inicio de sesión exitoso.',
                user: {
                    name: user.username,
                    avatar: user.avatar_url,
                    credits: parseFloat(user.credits),
                    currency: user.currency
                }
            });
        } else {
            res.status(401).json({ success: false, message: 'Contraseña incorrecta.' });
        }
    } catch (error) {
        console.error('❌ Error en el login en memoria:', error);
        res.status(500).json({ success: false, message: 'Error interno del servidor.' });
    }
});

// RUTA DE ADMIN
app.get('/admin', adminAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// RUTA DE TEST (IN-MEMORY)
app.get('/api/test-memory', async (req, res) => {
    res.json({
      status: 'success',
    message: 'Servidor funcionando en modo IN-MEMORY',
    data: {
      totalUsers: Object.keys(users).length,
      totalRooms: Object.keys(rooms).length,
      serverTime: new Date().toISOString()
    }
  });
});

// RUTA PARA EL JUEGO LUDO
app.get('/ludo.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'ludo.html'));
});

// Middleware para servir archivos estáticos
app.use(express.static(path.join(__dirname)));

// Ruta "catch-all" 
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// --- MANEJO DE SOCKETS ---
io.on('connection', (socket) => {
  console.log('✅ Un jugador se ha conectado:', socket.id);
  console.log('ESTADO ACTUAL DE LAS MESAS EN EL SERVIDOR:', rooms);

  socket.emit('lobbyChatHistory', lobbyChatHistory);
  socket.emit('updateRoomList', Object.values(rooms));

    // --- LÓGICA PARA EL PANEL DE ADMIN ---

    socket.on('admin:requestUserList', async () => {
        socket.join('admin-room');
        console.log(`Socket ${socket.id} se ha unido a la sala de administradores.`);

        socket.emit('admin:commissionData', commissionLog);

        // Obtener usuarios desde memoria
        const allUsers = Object.values(users).map(u => ({
            id: 'user_' + u.username.toLowerCase(),
            username: u.username,
            credits: parseFloat(u.credits),
            currency: u.currency
        }));
        
            io.to('admin-room').emit('admin:userList', allUsers);
        console.log(`[Admin] Lista de ${allUsers.length} usuarios enviada desde memoria.`);
    });

    socket.on('admin:updateCredits', async ({ userId, newCredits, newCurrency }) => {
        const credits = parseFloat(newCredits);
        const username = userId.replace(/^user_/, '');

        if (!isNaN(credits) && ['EUR', 'USD', 'COP'].includes(newCurrency) && users[username]) {
            console.log(`[Admin] Actualizando datos en memoria para ${username}: ${credits} ${newCurrency}`);

            // Actualizamos el objeto en memoria
            users[username].credits = credits;
            users[username].currency = newCurrency;

            // Notificamos al usuario si está conectado
                for (const [id, socketInstance] of io.of("/").sockets) {
                    if (socketInstance.userId === userId) {
                    socketInstance.emit('userStateUpdated', users[username]);
                        break; 
                }
            }

            // Reenviamos la lista actualizada al admin
            const allUsers = Object.values(users).map(u => ({
                id: 'user_' + u.username.toLowerCase(),
                username: u.username,
                credits: parseFloat(u.credits),
                currency: u.currency
            }));
            io.to('admin-room').emit('admin:userList', allUsers);
        } else {
            console.log(`[Admin] Error: datos inválidos o usuario ${username} no encontrado en memoria.`);
        }
    });

    socket.on('admin:deleteUser', async ({ userId }) => {
        console.log(`[Admin] Solicitud para eliminar al usuario ${userId}`);

        const username = userId.replace('user_', '');
        
        if (users[username]) {
            delete users[username];
            console.log(`[Admin] Usuario ${username} eliminado de la memoria.`);

            // Notificar al usuario si está conectado
            const userSocket = Object.keys(connectedUsers).find(
                socketId => connectedUsers[socketId].name === username
            );

            if (userSocket) {
                io.to(userSocket).emit('accountDeleted');
                delete connectedUsers[userSocket];
            }

            // Reenviamos la lista actualizada al admin
            const allUsers = Object.values(users).map(u => ({
                id: 'user_' + u.username.toLowerCase(),
                username: u.username,
                credits: parseFloat(u.credits),
                currency: u.currency
            }));
            io.to('admin-room').emit('admin:userList', allUsers);
        } else {
            console.log(`[Admin] No se pudo eliminar al usuario ${username}, no se encontró en memoria.`);
            socket.emit('admin:errorDeletingUser', { userId });
        }
    });

    socket.on('requestInitialData', () => {
        socket.emit('updateRoomList', Object.values(rooms));
    });

    socket.on('userLoggedIn', async ({ username, currency }) => {
        if (!username || !currency) return;

        const userId = 'user_' + username.toLowerCase();
        socket.userId = userId;

        console.log(`🔐 Usuario logueado: ${username} (${socket.id})`);

        connectedUsers[socket.id] = {
            username: username,
            status: 'En el Lobby'
        };
        broadcastUserListUpdate(io);

        // Obtenemos los datos desde nuestro objeto 'users' en memoria
        const user = users[username.toLowerCase()];

        if (user) {
            if (user.currency !== currency) {
                user.currency = currency; // Actualiza la moneda en memoria si es diferente
            }
            console.log(`[Lobby Login] Usuario ${userId} cargado desde memoria: ${user.credits} ${user.currency}`);
            socket.emit('userStateUpdated', user);
        } else {
            console.error(`❌ Error: el usuario '${username}' pasó el login pero no se encontró en memoria.`);
            // Creamos un usuario temporal para evitar que la app se rompa
            users[username.toLowerCase()] = {
                username: username.toLowerCase(),
                password_hash: '',
                credits: 0.00,
                currency: currency,
                avatar_url: '',
            };
            socket.emit('userStateUpdated', users[username.toLowerCase()]);
        }

        // Actualizar el panel de admin con los usuarios en memoria
        const allUsers = Object.values(users).map(u => ({
            id: 'user_' + u.username.toLowerCase(),
            username: u.username,
            credits: parseFloat(u.credits),
            currency: u.currency
        }));
        io.to('admin-room').emit('admin:userList', allUsers);

        // Enviar historial del chat (vacío por ahora en memoria)
        socket.emit('lobbyChatHistory', lobbyChatHistory);
    });

    socket.on('admin:resetCommissions', () => {
        console.log(`[Admin] Se han reiniciado las ganancias acumuladas.`);
        commissionLog = [];
        
        io.to('admin-room').emit('admin:commissionsReset');
    });

    socket.on('admin:requestRates', () => {
        socket.emit('admin:currentRates', exchangeRates);
    });

    socket.on('admin:updateRates', (newRates) => {
        exchangeRates = newRates;
        console.log('[Admin] Tasas de cambio actualizadas:', exchangeRates);
        io.to('admin-room').emit('admin:ratesUpdated', exchangeRates);
    });

  // --- LÓGICA DEL LOBBY ---

  socket.on('createLudoRoom', (settings) => {
    // ▼▼▼ LÓGICA DE `createLudoRoom` ACTUALIZADA ▼▼▼
    const username = connectedUsers[socket.id]?.username;

    if (!username) {
        console.error('❌ Usuario no autenticado intentando crear sala:', socket.id);
        return socket.emit('roomCreationFailed', { message: 'Debes iniciar sesión.' });
    }

    // ▼▼▼ CORRECCIÓN 1: Usar .toLowerCase() para encontrar al usuario ▼▼▼
    const userInfo = users[username.toLowerCase()];
    if (!userInfo) {
        console.error(`❌ No se encontró userInfo para ${username} (buscando como ${username.toLowerCase()})`);
        return socket.emit('roomCreationFailed', { message: 'Información de usuario no disponible.' });
    }

    // ▼▼▼ CORRECCIÓN 2: Validar apuesta + multa ▼▼▼
    const bet = parseFloat(settings.bet) || 0;
    const penalty = parseFloat(settings.penalty) || 0; // Obtener la multa
    const totalCostInRoomCurrency = bet + penalty; // Calcular el costo total
    
    const totalCostInUserCurrency = convertCurrency(totalCostInRoomCurrency, settings.betCurrency, userInfo.currency, exchangeRates);

    if (userInfo.credits < totalCostInUserCurrency) {
        console.log(`Fallo de créditos para ${username}: Tiene ${userInfo.credits} ${userInfo.currency}, necesita ${totalCostInUserCurrency} ${userInfo.currency}`);
        return socket.emit('roomCreationFailed', { 
            message: `No tienes suficientes créditos. Necesitas ${totalCostInUserCurrency.toFixed(2)} ${userInfo.currency}.` 
        });
    }
    // ▲▲▲ FIN DE LAS CORRECCIONES ▲▲▲

    const roomId = generateRoomId();

    // --- INICIO DE LÓGICA DE ASIGNACIÓN DE ASIENTOS ---
    const hostColor = settings.chosenColor || 'yellow';

    // 1. El colorMap es ESTÁTICO: define el color de cada asiento físico.
    // Asiento 0 = yellow (Abajo-Derecha)
    // Asiento 1 = green (Abajo-Izquierda)
    // Asiento 2 = red (Arriba-Izquierda)
    // Asiento 3 = blue (Arriba-Derecha)
    const colorMap = ['yellow', 'green', 'red', 'blue'];

    // 2. El host elige su color, lo que determina su asiento (seatIndex).
    const hostSeatIndex = colorMap.indexOf(hostColor);
    if (hostSeatIndex === -1) {
        console.error(`Error: Color de host inválido "${hostColor}"`);
        return socket.emit('roomCreationFailed', { message: 'Color de host inválido.' });
    }

    console.log(`[Sala ${roomId}] Anfitrión eligió ${hostColor} (Asiento ${hostSeatIndex}).`);
    // --- FIN DE LÓGICA DE ASIGNACIÓN ---

    // ▼▼▼ BLOQUE REEMPLAZADO (INICIALIZACIÓN DEL JUEGO) ▼▼▼
    const pieceCount = settings.pieceCount || 4;
    
    // 1. Inicializar las fichas para los 4 colores
    let initialPieces = {};
    const allColorsForPieces = ['yellow', 'green', 'red', 'blue'];
    allColorsForPieces.forEach(color => {
        initialPieces[color] = [];
        for (let i = 0; i < pieceCount; i++) {
            initialPieces[color].push({
                id: `${color}-${i + 1}`, // ej: yellow-1
                color: color,
                state: 'base', // 'base', 'active', 'home'
                position: -1,  // -1 = base
            });
        }
    });

    const newRoom = {
      roomId: roomId,
      hostId: socket.id,
        settings: { ...settings, roomName: settings.username, colorMap: colorMap, pieceCount: pieceCount, hostSeatIndex: hostSeatIndex },
      state: 'waiting',
        seats: [null, null, null, null],
        spectators: [],
        isPractice: false,
        
        // --- INICIO DE LA LÓGICA DEL JUEGO ---
        gameState: {
            pot: 0, // Bote del juego
            turn: {
                playerIndex: -1, // -1 = no empezado
                canRoll: true,
                dice: [0, 0],
                moves: [], // Movimientos pendientes
                doublesCount: 0,
                isMoving: false // <-- AÑADE ESTA LÍNEA
            },
            pieces: initialPieces,
            board: {
                // Puntos de salida
                start: { yellow: 5, blue: 22, red: 39, green: 56 },
                
                // Celdas seguras (según tus reglas)
                safe: [12, 17, 29, 34, 46, 51, 63, 68],
                
                // Celdas seguras de salida (con regla especial)
                startSafe: [5, 22, 39, 56],

                // Celdas de entrada a la meta
                entry: { yellow: 68, blue: 17, red: 34, green: 51 },

                // Celdas de la zona de meta (recorrido)
                home_stretch: {
                    yellow: [69, 70, 71, 72, 73, 74, 75], // 7 celdas
                    blue:   [76, 77, 78, 79, 80, 81, 82], // 7 celdas
                    red:    [83, 84, 85, 86, 87, 88, 89], // 7 celdas
                    green:  [90, 91, 92, 93, 94, 95, 96]  // 7 celdas
                },
                
                // Celda final (meta)
                goal: { yellow: 110, blue: 107, red: 99, green: 102 }
            }
        }
        // --- FIN DE LA LÓGICA DEL JUEGO ---
    };
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲

    // 3. Asignar al anfitrión a su asiento elegido
    newRoom.seats[hostSeatIndex] = {
        playerId: socket.id,
        playerName: username,
        avatar: userInfo.avatar_url,
        userId: settings.userId,
        status: 'waiting',
        color: hostColor // Asignar el color
    };

    rooms[roomId] = newRoom;
    socket.join(roomId);
    socket.currentRoomId = roomId;

    console.log(`✅ Mesa creada: ${roomId} por ${username}`);

    socket.emit('roomCreatedSuccessfully', {
        roomId: roomId,
        roomName: settings.username,
        seats: newRoom.seats,
        settings: newRoom.settings,
        mySeatIndex: hostSeatIndex, // El creador va a su asiento elegido
        gameState: newRoom.gameState // <-- AÑADE ESTA LÍNEA
    });

    broadcastRoomListUpdate(io);
    // ▲▲▲ FIN DE LA ACTUALIZACIÓN DE `createLudoRoom` ▲▲▲
  });

  socket.on('joinLudoRoom', ({ roomId, user }) => {
    // ▼▼▼ LÓGICA DE `joinLudoRoom` ACTUALIZADA ▼▼▼
    const room = rooms[roomId];

    if (!room) {
        return socket.emit('joinRoomFailed', { message: 'La sala no existe.' });
    }

    if (room.state !== 'waiting') {
        return socket.emit('joinRoomFailed', { message: 'El juego ya ha comenzado.' });
    }

    const username = user.username;
    const userInfo = users[username.toLowerCase()];

    if (!userInfo) {
        return socket.emit('joinRoomFailed', { message: 'Información de usuario no disponible.' });
    }

    const bet = parseFloat(room.settings.bet) || 0;
    const penalty = parseFloat(room.settings.penalty) || 0;
    const totalCostInRoomCurrency = bet + penalty;
    
    const totalCostInUserCurrency = convertCurrency(totalCostInRoomCurrency, room.settings.betCurrency, userInfo.currency, exchangeRates);

    if (userInfo.credits < totalCostInUserCurrency) {
        return socket.emit('joinRoomFailed', { 
            message: `No tienes suficientes créditos. Necesitas ${totalCostInUserCurrency.toFixed(2)} ${userInfo.currency}.` 
        });
    }

    const existingSeatIndex = room.seats.findIndex(s => s && s.playerId === socket.id);
    if (existingSeatIndex !== -1) {
        return socket.emit('joinRoomFailed', { message: 'Ya estás en esta sala.' });
    }

    // --- LÓGICA DE ASIGNACIÓN DE ASIENTOS (DIAGONAL PRIMERO) ---
    let emptySeatIndex = -1;
    const hostSeatIndex = room.settings.hostSeatIndex;

    // 1. Calcular el orden de prioridad de los asientos RELATIVO al host
    const diagonalSeat = (hostSeatIndex + 2) % 4;
    const leftSeat = (hostSeatIndex + 1) % 4; // Izquierda del host (sentido horario)
    const rightSeat = (hostSeatIndex + 3) % 4; // Derecha del host (sentido horario)

    // 2. Buscar asiento diagonal
    if (room.seats[diagonalSeat] === null) {
        emptySeatIndex = diagonalSeat;
    } 
    // 3. Buscar asiento 'izquierda' (del host)
    else if (room.seats[leftSeat] === null) {
        emptySeatIndex = leftSeat;
    } 
    // 4. Buscar asiento 'derecha' (del host)
    else if (room.seats[rightSeat] === null) {
        emptySeatIndex = rightSeat;
    }

    if (emptySeatIndex === -1) {
        // Esto solo debería pasar si la sala está llena
        return socket.emit('joinRoomFailed', { message: 'La sala está llena.' });
    }
    // --- FIN DE LÓGICA DE ASIGNACIÓN ---

    // Obtener el color asignado a este asiento físico
    const assignedColor = room.settings.colorMap[emptySeatIndex];

    room.seats[emptySeatIndex] = {
        playerId: socket.id,
        playerName: username,
        avatar: userInfo.avatar_url,
        userId: user.userId,
        status: 'waiting',
        color: assignedColor // Asignar el color del mapa
    };

    socket.join(roomId);
    socket.currentRoomId = roomId;

    console.log(`✅ ${username} se ha unido a la sala ${roomId} en el asiento ${emptySeatIndex}`);

    socket.emit('joinedRoomSuccessfully', {
        roomId: roomId,
        roomName: room.settings.roomName,
        seats: room.seats,
        settings: room.settings,
        mySeatIndex: emptySeatIndex, // Informar al jugador de su asiento
        gameState: room.gameState // <-- AÑADE ESTA LÍNEA
    });

    io.to(roomId).emit('playerJoined', getSanitizedRoomForClient(room));
    broadcastRoomListUpdate(io);
    // ▲▲▲ FIN DE LA ACTUALIZACIÓN DE `joinLudoRoom` ▲▲▲
  });

  // --- CHAT DEL LOBBY ---

  socket.on('sendLobbyChat', (data) => {
      if (!data || !data.text || !data.sender) return;

      const newMessage = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          from: data.sender,
          text: data.text,
          ts: Date.now()
      };

      lobbyChatHistory.push(newMessage);

      if (lobbyChatHistory.length > LOBBY_CHAT_HISTORY_LIMIT) {
          lobbyChatHistory.shift();
      }

      // Ya no guardamos en DB, solo en memoria
      console.log(`[Chat] ${data.sender}: ${data.text}`);

      io.emit('lobbyChatUpdate', newMessage);
  });

  // --- LÓGICA DEL JUEGO LUDO ---

  socket.on('joinLudoGame', (data) => {
    // ▼▼▼ FUNCIÓN 'joinLudoGame' ACTUALIZADA ▼▼▼
    const { roomId, userId } = data;
    
    if (!userId) {
        return socket.emit('ludoError', { message: 'Usuario no identificado.' });
    }
    
    const room = rooms[roomId];
    
    if (!room) {
        // Esto previene el error de la alerta
        return socket.emit('ludoError', { message: 'Sala no encontrada' }); 
    }

    // ¡CLAVE! Si la sala estaba marcada para eliminación, cancelar
    if (room._cleanupScheduled) {
        console.log(`[${roomId}] Jugador ${userId} se ha reconectado. Cancelando eliminación.`);
        delete room._cleanupScheduled;
    }

    socket.join(roomId);
    
    // Buscar el asiento del jugador por su 'userId' (que es el username)
    const mySeatIndex = room.seats.findIndex(s => s && s.userId === userId);

    if (mySeatIndex === -1) {
        // El jugador no está en esta sala, tratar como espectador
        console.log(`[${roomId}] ${userId} (Socket ${socket.id}) se unió como ESPECTADOR.`);
        socket.currentLudoRoom = roomId; // Se une a la sala, pero sin asiento
    } else {
        // El jugador SÍ está en la sala, re-asociar su nuevo socket.id
        console.log(`[${roomId}] ${userId} (Socket ${socket.id}) se RE-ASOCIÓ con el asiento ${mySeatIndex}.`);
        room.seats[mySeatIndex].playerId = socket.id;
        
        // Actualizar el estado del socket (para futuros disconnects)
        socket.currentRoomId = roomId; 
        socket.userId = room.seats[mySeatIndex].userId;
    }
    
    // Enviar estado actual del juego
    socket.emit('ludoGameState', {
        roomId: room.roomId,
        seats: room.seats,
        state: room.state,
        settings: room.settings,
        mySeatIndex: mySeatIndex, // Enviar el índice del asiento
        currentPlayer: room.currentPlayer || null,
        gameState: room.gameState // <--- LÍNEA MODIFICADA/AÑADIDA
    });
    // ▲▲▲ FIN DE LA ACTUALIZACIÓN ▲▲▲
  });

  // ▼▼▼ AÑADE ESTE NUEVO LISTENER COMPLETO ▼▼▼
  socket.on('ludoStartGame', (data) => {
    const { roomId } = data;
    const room = rooms[roomId];

    if (!room) return socket.emit('ludoError', { message: 'Sala no encontrada.' });
    if (room.state !== 'waiting') return socket.emit('ludoError', { message: 'El juego ya ha comenzado.' });
    
    // ▼▼▼ LÍNEA MODIFICADA ▼▼▼
    // Validamos usando el userId del asiento del host (hostSeatIndex)
    const hostSeatIndex = room.settings.hostSeatIndex;
    const hostSeat = room.seats[hostSeatIndex];
    if (!hostSeat || hostSeat.playerId !== socket.id) { 
        // Comprobamos si el socket actual coincide con el playerId del asiento del host
        return socket.emit('ludoError', { message: 'Solo el anfitrión puede iniciar el juego.' });
    }
    // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲

    const seatedPlayers = room.seats.filter(s => s !== null);
    if (seatedPlayers.length < 2) {
        return socket.emit('ludoError', { message: 'Se necesitan al menos 2 jugadores para empezar.' });
    }

    console.log(`[${roomId}] El anfitrión ${socket.id} ha iniciado el juego.`);

    const bet = parseFloat(room.settings.bet) || 0;
    const penalty = parseFloat(room.settings.penalty) || 0;
    const totalCostInRoomCurrency = bet + penalty;
    let totalPot = 0;
    let failedPlayers = [];

    // --- FASE 1: VALIDAR CRÉDITOS ---
    for (const seat of seatedPlayers) {
        const userInfo = users[seat.userId.replace('user_', '')];
        if (!userInfo) {
            failedPlayers.push({ name: seat.playerName, reason: 'Información no encontrada.' });
            continue;
        }

        const totalCostInUserCurrency = convertCurrency(totalCostInRoomCurrency, room.settings.betCurrency, userInfo.currency, exchangeRates);

        if (userInfo.credits < totalCostInUserCurrency) {
            failedPlayers.push({ name: seat.playerName, reason: 'Créditos insuficientes.' });
        }
    }

    if (failedPlayers.length > 0) {
        const errorMsg = 'No se puede iniciar el juego. Jugadores sin fondos: ' + failedPlayers.map(p => p.name).join(', ');
        console.warn(`[${roomId}] Fallo al iniciar: ${errorMsg}`);
        return socket.emit('ludoError', { message: errorMsg });
    }

    // --- FASE 2: COBRAR Y ACTUALIZAR ESTADO ---
    for (const seat of seatedPlayers) {
        const userInfo = users[seat.userId.replace('user_', '')];
        const totalCostInUserCurrency = convertCurrency(totalCostInRoomCurrency, room.settings.betCurrency, userInfo.currency, exchangeRates);

        // 1. Restar créditos
        userInfo.credits -= totalCostInUserCurrency;

        // 2. Sumar al bote (convertido a la moneda de la sala)
        totalPot += totalCostInRoomCurrency;

        // 3. Notificar al jugador su nuevo saldo
        // (Encontramos el socket.id del jugador, que puede haber cambiado)
        const playerSocket = io.sockets.sockets.get(seat.playerId);
        if (playerSocket) {
            playerSocket.emit('userStateUpdated', userInfo);
        }

        // 4. Marcar al jugador como 'jugando'
        seat.status = 'playing';
    }

    // 5. Actualizar el estado del juego en el servidor
    room.state = 'playing';
    room.gameState.pot = totalPot;
    room.gameState.turn.playerIndex = room.settings.hostSeatIndex; // El anfitrión empieza
    room.gameState.turn.canRoll = true;

    console.log(`[${roomId}] Juego iniciado. Bote: ${totalPot} ${room.settings.betCurrency}. Turno: Asiento ${room.settings.hostSeatIndex}`);

    // 6. Transmitir el inicio del juego a todos
    io.to(roomId).emit('ludoGameStarted', {
        gameState: room.gameState,
        seats: room.seats
    });
  });
  // ▲▲▲ FIN DEL LISTENER AÑADIDO ▲▲▲

  // ▼▼▼ LÓGICA DE DADOS ACTUALIZADA (CON CÁLCULO DE MOVIMIENTOS) ▼▼▼
  socket.on('ludoRollDice', (data) => {
    const { roomId } = data;
    const room = rooms[roomId];
    
    if (!room) return socket.emit('ludoError', { message: 'Sala no encontrada.' });
    if (room.state !== 'playing') return socket.emit('ludoError', { message: 'El juego no ha comenzado.' });
    
    const mySeatIndex = room.seats.findIndex(s => s && s.playerId === socket.id);
    if (mySeatIndex === -1) return socket.emit('ludoError', { message: 'No estás sentado en esta mesa.' });

    // --- VALIDACIÓN DE TURNO ---
    if (room.gameState.turn.playerIndex !== mySeatIndex) {
        return socket.emit('ludoError', { message: 'No es tu turno.' });
    }
    if (!room.gameState.turn.canRoll) {
        return socket.emit('ludoError', { message: 'Ya has lanzado, debes mover.' });
    }

    // ▼▼▼ AÑADE ESTE BLOQUE ▼▼▼
    // Notifica a TODOS que este jugador está lanzando los dados AHORA
    const playerName = room.seats[mySeatIndex].playerName;
    io.to(roomId).emit('ludoDiceRolling', {
        playerId: socket.id,
        playerName: playerName
    });
    console.log(`[${roomId}] Notificando que ${playerName} está lanzando...`);
    // ▲▲▲ FIN DEL BLOQUE AÑADIDO ▲▲▲

    // --- GENERAR DADOS ---
    const dice1 = Math.floor(Math.random() * 6) + 1;
    const dice2 = Math.floor(Math.random() * 6) + 1;
    const isDouble = (dice1 === dice2);
    // ▼▼▼ LOG DE GENERACIÓN ▼▼▼
    console.log(`[SERVER DICE GEN] Dados generados: ${dice1}, ${dice2}`);
    // ▲▲▲ FIN LOG ▲▲▲
    
    const playerColor = room.seats[mySeatIndex].color;
    console.log(`[${roomId}] ${playerName} (${playerColor}) lanzó: ${dice1}-${dice2}${isDouble ? ' (DOBLE)' : ''}`);

    // --- LÓGICA DE DOBLES Y SALIDA DE CASA ---
    const pieces = room.gameState.pieces[playerColor];
    const basePieces = pieces.filter(p => p.state === 'base');
    let piecesMovedOut = []; // Para registrar qué piezas salieron

    if (isDouble && basePieces.length > 0) {
        // *** REGLA NUEVA: SALEN TODAS LAS FICHAS DE CASA ***
        console.log(`[${roomId}] ¡DOBLE! Sacando ${basePieces.length} ficha(s) de ${playerColor} de la base.`);
        const startPosition = room.gameState.board.start[playerColor];
        
        basePieces.forEach(piece => {
            piece.state = 'active';
            piece.position = startPosition;
            piecesMovedOut.push(piece.id);

            // ▼▼▼ AÑADE ESTE BLOQUE COMPLETO ▼▼▼
            console.log(`[${roomId}] ${piece.id} sale a ${startPosition}. Comprobando muertes.`);

            // Iterar sobre todos los colores
            for (const color in room.gameState.pieces) {
                if (color === playerColor) continue; // Saltar mis propias fichas

                // Revisar las fichas del oponente
                room.gameState.pieces[color].forEach(opponentPiece => {
                    // Si una ficha oponente está activa en nuestra casilla de salida...
                    if (opponentPiece.state === 'active' && opponentPiece.position === startPosition) {
                        // ...la matamos
                        opponentPiece.state = 'base';
                        opponentPiece.position = -1;
                        console.log(`[${roomId}] ¡MATANZA AL SALIR! ${piece.id} ha comido a ${opponentPiece.id} en ${startPosition}`);
                    }
                });
            }
            // (Nota: Las reglas de "matar al salir" no suelen dar un turno extra)
            // ▲▲▲ FIN DEL BLOQUE A AÑADIR ▲▲▲
        });

        // Actualizar estado del turno: Se vuelve a tirar INMEDIATAMENTE
        room.gameState.turn.canRoll = true; // Puede volver a tirar
        room.gameState.turn.canRollAgain = false; // El beneficio del doble se usó para salir y volver a tirar
        room.gameState.turn.dice = [dice1, dice2]; // Guardamos el doble que sacó
        room.gameState.turn.moves = []; // No hay movimientos pendientes con este doble
        room.gameState.turn.possibleMoves = []; // No hay movimientos a elegir

        // Transmitir el resultado de los dados (el doble)
        io.to(roomId).emit('ludoDiceRolled', {
            playerId: socket.id,
            playerName: playerName,
            diceValues: [dice1, dice2],
            isDouble: true,
            turnData: room.gameState.turn // Estado actualizado: canRoll = true
        });

        // ▼▼▼ INICIO DE LA MODIFICACIÓN (RETRASO) ▼▼▼
        // Espera antes de enviar la actualización del tablero
        const RELEASE_DELAY = 1200; // Ajustado (1000ms de animación del cliente + 200ms de margen)
        console.log(`[${roomId}] Esperando ${RELEASE_DELAY}ms para mover fichas de la base...`);

        setTimeout(() => {
            // Asegúrate de que la sala todavía existe y el estado es relevante
            if (rooms[roomId] && rooms[roomId].state === 'playing') {
                console.log(`[${roomId}] Enviando actualización del tablero después del retraso.`);
                io.to(roomId).emit('ludoGameStateUpdated', {
                    newGameState: room.gameState, // El estado ya fue actualizado antes
                    moveInfo: { type: 'auto_release_all', playerColor, piecesMoved: piecesMovedOut, newPosition: startPosition }
                });
            }
        }, RELEASE_DELAY);
        // ▲▲▲ FIN DE LA MODIFICACIÓN (RETRASO) ▲▲▲

    } else {
        // *** CASO NORMAL (NO DOBLE O SIN FICHAS EN CASA) ***
        let possibleMoves = [];
        const activePieces = pieces.filter(p => p.state === 'active');
        const diceValuesToUse = [dice1, dice2]; // Dados disponibles
        
        // ▼▼▼ INICIO: CÁLCULO DE MOVIMIENTOS (CON REGLA 2) ▼▼▼
        console.log(`[${roomId}] Calculando movimientos para ${playerName} (${playerColor}) con dados ${dice1}-${dice2}`);

        const allPieces = room.gameState.pieces;
        const boardRules = room.gameState.board;
        const allSafeSquares = [...boardRules.safe, ...boardRules.startSafe];

        // --- Funciones de Ayuda para la simulación ---

        // Función 1: Comprueba si un movimiento es un "Kill Move"
        const isKillMove = (targetPos, color) => {
            if (allSafeSquares.includes(targetPos)) return false; // No se mata en casillas seguras
            for (const c in allPieces) {
                if (c === color) continue;
                if (allPieces[c].some(p => p.state === 'active' && p.position === targetPos)) {
                    return true; // Encontró una ficha oponente
                }
            }
            return false;
        };

        // Función 2: Comprueba si el 'otro' dado puede ser jugado por 'otra' ficha
        const canPlayOtherDie = (otherDie, pieceToExcludeId) => {
            // Itera sobre todas las piezas activas EXCEPTO la que va a matar
            const otherPieces = pieces.filter(p => p.state === 'active' && p.id !== pieceToExcludeId);
            for (const otherPiece of otherPieces) {
                const { finalPosition } = calculatePath(playerColor, otherPiece.position, otherDie, boardRules);
                if (finalPosition !== null) {
                    return true; // ¡Encontró un movimiento válido!
                }
            }
            return false; // No se encontró ningún movimiento para el otro dado
        };
        // --- Fin Funciones de Ayuda ---

        activePieces.forEach(piece => {
            const dice = [dice1, dice2];

            // 1. Comprobar movimientos de dados individuales
            dice.forEach((dieValue, index) => {
                if (index === 1 && dice[0] === dice[1]) return; // Evitar procesar el segundo dado si es un doble

                const otherDieValue = dice[index === 0 ? 1 : 0];
                const result = calculatePath(playerColor, piece.position, dieValue, boardRules);

                if (result.finalPosition !== null) {
                    let isValid = true;
                    // Es un Kill Move?
                    if (isKillMove(result.finalPosition, playerColor)) {
                        // Sí. Comprobar Prerrequisito (Regla 2)
                        if (!canPlayOtherDie(otherDieValue, piece.id)) {
                            isValid = false; // Inválido. No se puede mover el otro dado.
                            console.log(`[${roomId}] RECHAZADO (Regla 2): Mover ${piece.id} con ${dieValue} (MATA) pero no se puede jugar ${otherDieValue}`);
                        }
                    }

                    if (isValid) {
                        possibleMoves.push({
                            type: 'move_active_piece', pieceId: piece.id, diceValue: dieValue, targetPosition: result.finalPosition
                        });
                    }
                }
            });

            // 2. Comprobar movimiento con la SUMA (solo si no es doble)
            if (dice1 !== dice2) {
                 const sumDice = dice1 + dice2;
                 const resultSum = calculatePath(playerColor, piece.position, sumDice, boardRules);
                 if (resultSum.finalPosition !== null) {
                      // La Regla 2 no aplica a la suma, es un movimiento directo
                      possibleMoves.push({
                          type: 'move_active_piece', pieceId: piece.id, diceValue: sumDice, targetPosition: resultSum.finalPosition
                      });
                 }
            }
        });
        // ▲▲▲ FIN: CÁLCULO DE MOVIMIENTOS (CON REGLA 2) ▲▲▲

        // Actualizar estado del turno
        room.gameState.turn.dice = [dice1, dice2];
        room.gameState.turn.canRoll = false; // Ahora debe mover (si hay movimientos)
        room.gameState.turn.canRollAgain = isDouble; // Podrá volver a tirar DESPUÉS de mover si sacó doble aquí
        room.gameState.turn.moves = [dice1, dice2];
        room.gameState.turn.possibleMoves = possibleMoves;
        // ▼▼▼ LOG DE ALMACENAMIENTO ▼▼▼
        console.log(`[SERVER DICE STORE] Almacenando dados en turn.moves: ${room.gameState.turn.moves.join(', ')}`);
        // ▲▲▲ FIN LOG ▲▲▲

        console.log(`[${roomId}] Movimientos posibles para ${playerName}:`, possibleMoves);

        // Comprobar si se debe pasar el turno automáticamente
        if (possibleMoves.length === 0 && !isDouble) {
            // No sacó doble y NO tiene movimientos posibles
            console.log(`[${roomId}] ${playerName} no tiene movimientos válidos. Pasando turno...`);
            // ▼▼▼ LOG ANTES DE EMIT ▼▼▼
            console.log(`[SERVER DICE EMIT] Enviando ludoDiceRolled con diceValues: ${dice1}, ${dice2} y turnData.moves: ${room.gameState.turn.moves.join(', ')}`);
            // ▲▲▲ FIN LOG ▲▲▲
            
            io.to(roomId).emit('ludoDiceRolled', {
                playerId: socket.id,
                playerName: playerName,
                diceValues: [dice1, dice2],
                isDouble: false,
                turnData: room.gameState.turn 
            });
            
            // ▼▼▼ MODIFICA ESTA LÍNEA ▼▼▼
            setTimeout(() => { passTurn(room, io); }, 2200); // 1s anim + 1s espera + 0.2s buffer
            // ▲▲▲ FIN ▲▲▲

        } else if (possibleMoves.length === 0 && isDouble) {
             // Sacó doble pero no tiene fichas activas para mover (todas están en casa o meta)
             console.log(`[${roomId}] ${playerName} sacó doble pero no tiene fichas activas. Vuelve a tirar.`);
             room.gameState.turn.canRoll = true; // Permite tirar de nuevo
             room.gameState.turn.canRollAgain = false; // Ya se usó el beneficio
             room.gameState.turn.moves = [];
             room.gameState.turn.possibleMoves = [];
             // ▼▼▼ LOG ANTES DE EMIT ▼▼▼
             console.log(`[SERVER DICE EMIT] Enviando ludoDiceRolled con diceValues: ${dice1}, ${dice2} y turnData.moves: ${room.gameState.turn.moves.join(', ')}`);
             // ▲▲▲ FIN LOG ▲▲▲

             io.to(roomId).emit('ludoDiceRolled', {
                 playerId: socket.id,
                 playerName: playerName,
                 diceValues: [dice1, dice2],
                 isDouble: true,
                 turnData: room.gameState.turn // canRoll = true
             });
             // No se pasa el turno

        } else {
            // Hay movimientos posibles
            // ▼▼▼ LOG ANTES DE EMIT ▼▼▼
            console.log(`[SERVER DICE EMIT] Enviando ludoDiceRolled con diceValues: ${dice1}, ${dice2} y turnData.moves: ${room.gameState.turn.moves.join(', ')}`);
            // ▲▲▲ FIN LOG ▲▲▲
            
            io.to(roomId).emit('ludoDiceRolled', {
                playerId: socket.id,
                playerName: playerName,
                diceValues: [dice1, dice2],
                isDouble: isDouble,
                turnData: room.gameState.turn
            });
        }
    }
});
  // ▲▲▲ FIN DE LA LÓGICA DE DADOS ▲▲▲

  // ▼▼▼ LISTENER DE MOVIMIENTO DE FICHA ACTUALIZADO ▼▼▼
  socket.on('ludoMovePiece', (data) => {
    const { roomId, move } = data; // 'move' contendrá { type: 'move_from_base', pieceId: 'yellow-1' }
    const room = rooms[roomId];
    
    // ▼▼▼ AÑADE ESTE BLOQUE ▼▼▼
    if (room && room.gameState.turn.isMoving) {
        console.warn(`[${roomId}] RECHAZADO: Se recibió un movimiento mientras otro estaba en progreso.`);
        return socket.emit('ludoError', { message: 'Espera a que termine el movimiento anterior.' });
    }
    // ▲▲▲ FIN DEL BLOQUE ▲▲▲

    if (!room) return socket.emit('ludoError', { message: 'Sala no encontrada.' });
    if (room.state !== 'playing') return socket.emit('ludoError', { message: 'El juego no ha comenzado.' });

    const mySeatIndex = room.seats.findIndex(s => s && s.playerId === socket.id);
    if (mySeatIndex === -1) return socket.emit('ludoError', { message: 'No estás sentado.' });
    if (room.gameState.turn.playerIndex !== mySeatIndex) return socket.emit('ludoError', { message: 'No es tu turno.' });

    const playerColor = room.seats[mySeatIndex].color;
    const playerName = room.seats[mySeatIndex].playerName; // <-- AÑADE ESTA LÍNEA
    const turnData = room.gameState.turn;
    // ▼▼▼ AÑADE ESTA LÍNEA ▼▼▼
    const gameStateRefForTurnStart = JSON.parse(JSON.stringify(room.gameState)); // Copia profunda para referencia

    // --- VALIDAR EL MOVIMIENTO ---
    // ▼▼▼ BLOQUE COMENTADO (SALIDA AUTOMÁTICA CON DOBLES) ▼▼▼
    /*
    let isValidMove = false;
    
    if (move.type === 'move_from_base') {
        // 1. ¿El jugador tiene permitido este *tipo* de movimiento?
        isValidMove = turnData.possibleMoves.some(p => p.type === 'move_from_base');
        
        // 2. ¿La ficha que quiere mover ('move.pieceId') está en su base?
        const pieceToMove = room.gameState.pieces[playerColor].find(p => p.id === move.pieceId);
        
        if (isValidMove && pieceToMove && pieceToMove.state === 'base') {
            console.log(`[${roomId}] ${playerColor} saca la ficha ${move.pieceId} de la base.`);
            
            // --- EJECUTAR MOVIMIENTO ---
            // 1. Mover ficha
            const startPosition = room.gameState.board.start[playerColor];
            pieceToMove.state = 'active';
            pieceToMove.position = startPosition;
            
            // TODO: Implementar regla de "matar al salir"
            
            // 2. Actualizar estado del turno
            // Según tus reglas, sacar con doble permite volver a tirar
            turnData.canRoll = true; // ¡Vuelve a tirar!
            turnData.canRollAgain = false; // Ya se usó el beneficio del doble
            turnData.moves = []; // Se consumen los dados
            turnData.possibleMoves = [];

            // 3. Transmitir el estado actualizado a TODOS
            io.to(roomId).emit('ludoGameStateUpdated', {
                newGameState: room.gameState,
                moveInfo: { ...move, playerColor, newPosition: startPosition }
            });
            
        } else {
            return socket.emit('ludoError', { message: 'Movimiento inválido.' });
        }
    }
    */
    // ▲▲▲ FIN DEL BLOQUE COMENTADO ▲▲▲
    
    // ▼▼▼ AÑADE ESTE BLOQUE 'IF' ▼▼▼
    if (move.type === 'move_active_piece') {
        const { pieceId, diceValue } = move;
        // ▼▼▼ LOG DE INICIO ▼▼▼
        console.log(`[SERVER MOVE INIT] Recibido: Mover ${pieceId} con ${diceValue}. Dados disponibles ANTES: ${turnData.moves.join(', ')}`);
        // ▲▲▲ FIN LOG ▲▲▲
        console.log(`[${roomId}] ${playerColor} quiere mover ${pieceId} con dado ${diceValue}`);

        // 1. Encuentra el movimiento específico en los posibles
        const validMove = turnData.possibleMoves.find(
            p => p.type === 'move_active_piece' && p.pieceId === pieceId && p.diceValue === diceValue
        );
        
        // 2. Encuentra la ficha a mover
        const pieceToMove = room.gameState.pieces[playerColor].find(p => p.id === pieceId);

        // 3. Verifica si el movimiento (dado o suma) es válido con los dados disponibles
        let remainingDice = [...turnData.moves]; // Copia de los dados actuales
        let isValidDiceChoice = false;

        // Comprobación A: ¿Es un movimiento de SUMA?
        if (remainingDice.length === 2 && (remainingDice[0] + remainingDice[1] === diceValue)) {
            // Sí, es la suma y ambos dados están disponibles
            remainingDice = []; // Se consumen ambos dados
            isValidDiceChoice = true;
            console.log(`[${roomId}] Validado como SUMA (${diceValue}). Dados restantes: []`);
        }
        // Comprobación B: ¿Es un movimiento de dado INDIVIDUAL?
        else {
            const dieIndex = remainingDice.indexOf(diceValue);
            if (dieIndex > -1) {
                // Sí, es un dado individual y está disponible
                remainingDice.splice(dieIndex, 1); // Quitar solo ese dado
                isValidDiceChoice = true;
                console.log(`[${roomId}] Validado como dado INDIVIDUAL (${diceValue}). Dados restantes: [${remainingDice.join(', ')}]`);
            }
        }

        // Si ninguna comprobación fue exitosa, el movimiento es inválido
        if (!isValidDiceChoice) {
             console.warn(`[${roomId}] Movimiento inválido: ${diceValue} no es jugable con los dados [${turnData.moves.join(', ')}].`);
             // Envía un error específico para que el cliente sepa qué falló
             return socket.emit('ludoError', { message: `Movimiento inválido (dado ${diceValue} no disponible o suma incorrecta).` });
        }
        // Si llegamos aquí, 'isValidDiceChoice' es true y 'remainingDice' está actualizado
        // (ya no necesitamos la variable 'usedSum')

        // ▼▼▼ LOG DESPUÉS DE VALIDAR DADO ▼▼▼
        console.log(`[SERVER MOVE EXEC] Movimiento ${diceValue} validado. Dados restantes DESPUÉS: ${remainingDice.join(', ')}`);
        // ▲▲▲ FIN LOG ▲▲▲


        if (validMove && pieceToMove && pieceToMove.state === 'active') {
             // ▼▼▼ INICIO: VERIFICACIÓN "MATAR ES OBLIGATORIO" (LÓGICA CORREGIDA v3) ▼▼▼
             const initialPossibleMoves = gameStateRefForTurnStart.turn.possibleMoves || [];
             // Filtra TODOS los movimientos que eran matanzas al INICIO del turno
             const potentialKillMovesAtTurnStart = initialPossibleMoves.filter(move =>
                 move.type === 'move_active_piece' && isKillMove(move.targetPosition, playerColor, gameStateRefForTurnStart.pieces, room.gameState.board) // Usa el estado de piezas del inicio
             );
             // Extrae las CASILLAS donde se podía matar
             const targetKillPositions = [...new Set(potentialKillMovesAtTurnStart.map(m => m.targetPosition))]; // Array de números [11, 45, ...]

             const mustKill = potentialKillMovesAtTurnStart.length > 0;
             const chosenMoveIsKill = isKillMove(validMove.targetPosition, playerColor, room.gameState.pieces, room.gameState.board); // Re-verifica el mov actual

             // ¿Había opción de matar AL INICIO Y el movimiento elegido AHORA NO mata?
             if (mustKill && !chosenMoveIsKill) {
                 console.log(`[${roomId}] Movimiento no matador (${pieceId} con ${diceValue}). Había matanza(s) posible(s) hacia [${targetKillPositions.join(', ')}] al inicio.`);

                 // Ahora, SIMULAMOS si todavía es posible aterrizar en ALGUNA de las casillas de matanza obligatoria
                 // con los dados RESTANTES ('remainingDice') y las fichas en su posición ACTUAL
                 let killStillPossible = false;
                 const activePiecesNow = room.gameState.pieces[playerColor].filter(p => p.state === 'active'); // Fichas activas AHORA

                 // Si aún quedan dados por jugar...
                 if (remainingDice.length > 0) {
                     console.log(`[${roomId}] Verificando si aún se puede matar con dados restantes: [${remainingDice.join(', ')}] hacia [${targetKillPositions.join(', ')}]`);

                     // Itera sobre cada ficha activa AHORA
                     for (const piece of activePiecesNow) {
                         // Comprueba cada dado restante
                         for (const die of remainingDice) {
                             const simulatedPath = calculatePath(playerColor, piece.position, die, room.gameState.board);
                             // ¿Aterriza en ALGUNA de las casillas de matanza?
                             if (simulatedPath.finalPosition !== null && targetKillPositions.includes(simulatedPath.finalPosition)) {
                                 killStillPossible = true;
                                 console.log(`[${roomId}] OK: Aún es posible matar. ${piece.id} (en ${piece.position}) puede llegar a ${simulatedPath.finalPosition} con ${die}.`);
                                 break; // Salir del bucle de dados
                             }
                         }
                         if (killStillPossible) break; // Salir del bucle de fichas

                         // Si quedan 2 dados, comprueba la suma
                         if (remainingDice.length === 2 && !killStillPossible) {
                             const sumDie = remainingDice[0] + remainingDice[1];
                             const simulatedSumPath = calculatePath(playerColor, piece.position, sumDie, room.gameState.board);
                             // ¿Aterriza en ALGUNA de las casillas de matanza?
                             if (simulatedSumPath.finalPosition !== null && targetKillPositions.includes(simulatedSumPath.finalPosition)) {
                                 killStillPossible = true;
                                 console.log(`[${roomId}] OK: Aún es posible matar. ${piece.id} (en ${piece.position}) puede llegar a ${simulatedSumPath.finalPosition} con la suma ${sumDie}.`);
                                 break; // Salir del bucle de fichas (ya no necesita comprobar más dados)
                             }
                         }
                         if (killStillPossible) break; // Salir del bucle de fichas
                     }
                 } else {
                     // No quedan dados, y no se mató -> Falta definitiva si había que matar
                      console.log(`[${roomId}] No quedan dados y no se realizó la matanza obligatoria.`);
                      // killStillPossible sigue siendo false
                 }

                 // Si, después de verificar TODAS las fichas y dados restantes, NINGUNA matanza obligatoria es posible... ¡FALTA!
                 if (!killStillPossible) {
                     console.log(`[${roomId}] ¡FALTA! Ya no es posible realizar ninguna matanza obligatoria.`);

                     // Penalizamos la ficha del PRIMER movimiento de matar que se encontró al inicio del turno
                     const penalizedPieceData = potentialKillMovesAtTurnStart[0];
                     const penalizedPieceCurrentState = room.gameState.pieces[playerColor].find(p => p.id === penalizedPieceData.pieceId);

                     if (penalizedPieceCurrentState && penalizedPieceCurrentState.state === 'active') {
                         let targetPieceId = null; // Encontrar ID de la ficha objetivo (usando estado inicial)
                         for (const oppColor in gameStateRefForTurnStart.pieces) {
                             if (oppColor === playerColor) continue;
                             const oppPiece = gameStateRefForTurnStart.pieces[oppColor].find(p => p.state === 'active' && p.position === penalizedPieceData.targetPosition);
                             if (oppPiece) { targetPieceId = oppPiece.id; break; }
                         }

                         io.to(roomId).emit('ludoFoulPenalty', {
                             penalizedPieceId: penalizedPieceCurrentState.id,
                             killingPieceId: penalizedPieceCurrentState.id, // Es la misma
                             playerColor: playerColor,
                             killingPiecePosition: penalizedPieceCurrentState.position, // Su posición ANTES de penalizar
                             targetKillPosition: penalizedPieceData.targetPosition, // Dónde DEBÍA matar
                             targetPieceId: targetPieceId
                         });

                         // Actualizar estado de la ficha penalizada EN EL SERVIDOR
                         penalizedPieceCurrentState.state = 'base';
                         penalizedPieceCurrentState.position = -1;
                         console.log(`[${roomId}] Ficha ${penalizedPieceCurrentState.id} penalizada y movida a base.`);
                     } else {
                          console.warn(`[${roomId}] Se detectó falta, pero no se encontró la ficha a penalizar (${penalizedPieceData?.pieceId}) o ya no estaba activa.`);
                     }
                 } else {
                     // Aún es posible matar, no se penaliza por ahora.
                     console.log(`[${roomId}] No se penaliza AÚN. Matanza obligatoria todavía posible con dados restantes.`);
                 }
             }
             // ▲▲▲ FIN: VERIFICACIÓN "MATAR ES OBLIGATORIO" (LÓGICA CORREGIDA v3) ▲▲▲

             // ▼▼▼ Esta línea ya existe (aprox. 1053) ▼▼▼
             room.gameState.turn.isMoving = true; // ¡BLOQUEA EL ESTADO!
             // ▲▲▲ FIN ▲▲▲

             console.log(`[${roomId}] Movimiento válido: ${pieceId} a ${validMove.targetPosition}`);
            
            // ▼▼▼ INICIO: MODIFICACIÓN USO calculatePath ▼▼▼
            // Calcula la ruta y la posición final USANDO LA NUEVA FUNCIÓN
            const { finalPosition, path: movePath } = calculatePath(playerColor, pieceToMove.position, diceValue, room.gameState.board);

            // Comprobación adicional: ¿El movimiento calculado coincide con el esperado?
            if (finalPosition === null || finalPosition !== validMove.targetPosition) {
                 console.error(`[${roomId}] DISCREPANCIA: Movimiento validado a ${validMove.targetPosition}, pero calculatePath dio ${finalPosition}. Move:`, move);
                 // Por ahora, confiamos en validMove.targetPosition pero reportamos el error
            }

            console.log(`[${roomId}] Movimiento válido: ${pieceId} de ${pieceToMove.position} a ${validMove.targetPosition}. Ruta: [${movePath.join(', ')}]`);
            const startPosition = pieceToMove.position; // Guarda la posición ANTES de mover
            // ▲▲▲ FIN: MODIFICACIÓN USO calculatePath ▲▲▲
            
            // --- EJECUTAR MOVIMIENTO ---
            // a. Mover ficha
            pieceToMove.position = validMove.targetPosition;

            // ▼▼▼ AÑADE ESTE BLOQUE COMPLETO ▼▼▼
            const landingPosition = validMove.targetPosition;
            const allSafeSquares = [
                ...room.gameState.board.safe, 
                ...room.gameState.board.startSafe
            ];
            const isSafeSquare = allSafeSquares.includes(landingPosition);
            let killOccurred = false; // Bandera para el turno extra

            // Si la casilla NO es segura, comprobar si hay muertes
            if (!isSafeSquare) {
                for (const color in room.gameState.pieces) {
                    if (color === playerColor) continue; // No matarnos a nosotros mismos

                    room.gameState.pieces[color].forEach(opponentPiece => {
                        // Si un oponente está en la misma casilla...
                        if (opponentPiece.state === 'active' && opponentPiece.position === landingPosition) {
                            // ...lo matamos
                            opponentPiece.state = 'base';
                            opponentPiece.position = -1;
                            killOccurred = true;
                            turnData.canRollAgain = true; // Guardar el bono en el estado del turno
                            console.log(`[${roomId}] ¡MATANZA! ${pieceId} (${playerColor}) ha comido a ${opponentPiece.id} en ${landingPosition}`);
                        }
                    });
                }
            }
            // ▲▲▲ FIN DEL BLOQUE A AÑADIR ▲▲▲
            
            // ▼▼▼ INICIO DE LA CORRECCIÓN (LÓGICA DE VICTORIA) ▼▼▼
            
            // b. ¿La ficha llegó a la meta?
            const goalCell = room.gameState.board.goal[playerColor];
            let goalOccurred = false; // <-- AÑADE ESTA LÍNEA
            if (pieceToMove.position === goalCell) {
                goalOccurred = true; // <-- AÑADE ESTA LÍNEA
                turnData.canRollAgain = true; // Guardar el bono en el estado del turno
                console.log(`[${roomId}] ¡La ficha ${pieceToMove.id} ha llegado a la meta!`);
                
                // c. ¿Ha ganado el jugador?
                if (checkWinCondition(room, playerColor)) {
                    console.log(`[${roomId}] ¡¡¡VICTORIA PARA ${playerColor}!!!`);
                    
                    // 1. Marcar el estado del juego como terminado
                    room.state = 'post-game'; // Nuevo estado
                    
                    // 2. Notificar a todos
                    const winnerSeat = room.seats.find(s => s && s.color === playerColor);
                    const winnerName = winnerSeat ? winnerSeat.playerName : playerColor;
                    
                    // TODO: Lógica de pago de premios
                    
                    io.to(roomId).emit('ludoGameOver', {
                        winnerName: winnerName,
                        winnerColor: playerColor,
                        winnerAvatar: winnerSeat ? winnerSeat.avatar : '',
                        winnings: room.gameState.pot // (Simplificado: el ganador se lleva todo)
                    });
                    
                    // Detenemos la ejecución del movimiento (no se pasa turno)
                    return;
                }
            }
            // ▲▲▲ FIN DE LA CORRECCIÓN (LÓGICA DE VICTORIA) ▲▲▲
            
            // d. Actualizar estado del turno
            turnData.moves = remainingDice; // Actualiza los dados restantes
            // ▼▼▼ LOG DESPUÉS DE ACTUALIZAR ▼▼▼
            console.log(`[SERVER MOVE STORE] Actualizando turnData.moves a: ${turnData.moves.join(', ')}`);
            // ▲▲▲ FIN LOG ▲▲▲
            turnData.possibleMoves = []; // Limpia movimientos, se recalcularán si es necesario
            turnData.canRoll = false; // Por defecto no puede tirar de nuevo

            // c. ¿Quedan dados por mover? Recalcular movimientos posibles
            if (turnData.moves.length > 0) {
                 console.log(`[${roomId}] Queda dado ${turnData.moves[0]}. Recalculando...`);
                 const remainingDie = turnData.moves[0];

                 // ▼▼▼ INICIO DE LA LÓGICA (REGLA 1) ▼▼▼
                 // Filtra las piezas activas
                 let piecesToTest = room.gameState.pieces[playerColor].filter(p => p.state === 'active');

                 // Si fue un KILL, excluimos la ficha que acaba de matar (pieceId)
                 if (killOccurred) {
                     console.log(`[${roomId}] Regla 1: Fue un KILL. Excluyendo ${pieceId} del próximo movimiento.`);
                     piecesToTest = piecesToTest.filter(p => p.id !== pieceId);
                 }
                 // ▲▲▲ FIN DE LA LÓGICA (REGLA 1) ▲▲▲

                 // Iterar SOLO sobre las piezas válidas
                 piecesToTest.forEach(piece => {
                      const result = calculatePath(playerColor, piece.position, remainingDie, room.gameState.board);
                      if (result.finalPosition !== null) {
                           turnData.possibleMoves.push({
                                type: 'move_active_piece', pieceId: piece.id, diceValue: remainingDie, targetPosition: result.finalPosition
                           });
                      }
                 });
                 console.log(`[${roomId}] Nuevos movimientos posibles:`, turnData.possibleMoves);

                 // Si no hay movimientos posibles con el dado restante (incluso después de aplicar la Regla 1)
                 if (turnData.possibleMoves.length === 0) {
                      // Y no puede volver a tirar por un doble o un bono (lo cual se manejaría abajo)
                      if (!turnData.canRollAgain && !killOccurred && !goalOccurred) {
                           console.log(`[${roomId}] No hay movimientos para el dado restante ${turnData.moves[0]}. Pasando turno...`);

                           io.to(roomId).emit('ludoGameStateUpdated', {
                                newGameState: room.gameState,
                                moveInfo: { ...move, playerColor, startPosition, newPosition: validMove.targetPosition, movePath }
                           });
                           room.gameState.turn.isMoving = false; // LIBERA EL BLOQUEO

                           setTimeout(() => passTurn(room, io), 1000); // 1s de retraso
                           return; // Salimos de la función
                      }
                 }

                 // ▼▼▼ AÑADE ESTE BLOQUE 'ELSE' COMPLETO ▼▼▼
                 else {
                    // Hay movimientos posibles con el dado restante. Emitir estado.
                    console.log(`[SERVER MOVE EMIT] Quedan movimientos. Enviando ludoGameStateUpdated con newGameState.turn.moves: ${turnData.moves.join(', ')}`);
                    io.to(roomId).emit('ludoGameStateUpdated', {
                        newGameState: room.gameState,
                        moveInfo: { ...move, playerColor, startPosition, newPosition: validMove.targetPosition, movePath }
                    });
                    room.gameState.turn.isMoving = false; // ¡LIBERA EL BLOQUEO!
                    return; // ¡IMPORTANTE: Detener ejecución aquí!
                 }
                 // ▲▲▲ FIN DEL BLOQUE 'ELSE' A AÑADIR ▲▲▲

            } else {
                 // No quedan dados. Comprobar bonos (Matar > Meta > Doble)
                 let hasBonus = false;

                 // 1. ¿Ha matado a una ficha ESTE MOVIMIENTO?
                 if (killOccurred) {
                      console.log(`[${roomId}] Bono (Regla 3): ${playerName} ha comido una ficha. ¡Tira de nuevo!`);
                      turnData.canRoll = true;
                      turnData.canRollAgain = false; // El bono de matar consume cualquier bono de doble
                      hasBonus = true;
                 }
                 // 2. ¿Ha llegado a la meta ESTE MOVIMIENTO? (y no mató)
                 else if (goalOccurred) {
                      console.log(`[${roomId}] Bono (Regla 4): ${playerName} ha metido una ficha a la meta. ¡Tira de nuevo!`);
                      turnData.canRoll = true;
                      turnData.canRollAgain = false; // El bono de meta consume cualquier bono de doble
                      hasBonus = true;
                 }
                 // 3. ¿Ganó un bono en un movimiento ANTERIOR (doble o matanza)?
                 else if (turnData.canRollAgain) {
                      console.log(`[${roomId}] Bono (Guardado): ${playerName} tiene un bono guardado. ¡Tira de nuevo!`);
                      turnData.canRoll = true;
                      turnData.canRollAgain = false; // Ya se usó el beneficio
                      hasBonus = true;
                 } 

                 // 4. Emitir el estado final y decidir si pasar turno

                 // Emitir el resultado del movimiento actual
                 console.log(`[SERVER MOVE EMIT] (Final) Enviando ludoGameStateUpdated con newGameState.turn.moves: ${turnData.moves.join(', ')}`);
                 io.to(roomId).emit('ludoGameStateUpdated', {
                      newGameState: room.gameState,
                      moveInfo: { ...move, playerColor, startPosition, newPosition: validMove.targetPosition, movePath }
                 });
                 room.gameState.turn.isMoving = false; // LIBERA EL BLOQUEO

                // Si NO hay bono, pasar el turno
                if (!hasBonus) {
                   console.log(`[${roomId}] ${playerName} usó todos los dados. Pasando turno...`);
                   // ▼▼▼ MODIFICA ESTA LÍNEA ▼▼▼
                   setTimeout(() => passTurn(room, io), 2200); // 1s anim + 1s espera + 0.2s buffer
                   // ▲▲▲ FIN ▲▲▲
                }

                 return; // ¡IMPORTANTE: Detener ejecución aquí!
            }

        } else {
             console.warn(`[${roomId}] Movimiento inválido rechazado:`, move);
             return socket.emit('ludoError', { message: 'Movimiento inválido.' });
        }
    }
    // ▲▲▲ FIN DEL BLOQUE AÑADIDO ▲▲▲
    
  });
  // ▲▲▲ FIN DEL LISTENER DE MOVIMIENTO ▲▲▲

  socket.on('sendLudoGameChat', (data) => {
    const { roomId, text, sender } = data;
    io.to(roomId).emit('gameChatUpdate', { sender, text, ts: Date.now() });
  });

  // --- DESCONEXIÓN ---

  socket.on('disconnect', () => {
    console.log(`❌ Un jugador se ha desconectado: ${socket.id}`);

    if (connectedUsers[socket.id]) {
        console.log(`Usuario desconectado: ${connectedUsers[socket.id].name}`);
        delete connectedUsers[socket.id];
        broadcastUserListUpdate(io);
    }

    if (socket.currentRoomId) {
        handlePlayerDeparture(socket.currentRoomId, socket.id, io);
    }
  });

}); // Cierre de io.on('connection')

// Iniciar el servidor
server.listen(PORT, () => {
  console.log(`🚀 Servidor Ludo escuchando en http://localhost:${PORT}`);
  console.log(`📁 Modo: IN-MEMORY (sin base de datos)`);
  console.log(`👥 Usuarios en memoria: ${Object.keys(users).length}`);
  console.log(`🎮 Salas activas: ${Object.keys(rooms).length}`);
});