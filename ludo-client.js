// ludo-client.js

document.addEventListener('DOMContentLoaded', function() {

    // Conectar al mismo servidor
    const socket = io(window.location.origin);
    
    // Obtener el ID de la sala desde la URL
    const urlParams = new URLSearchParams(window.location.search);
    const roomId = urlParams.get('roomId');
    
    if (!roomId) {
        alert('Error: No se encontró ID de la sala.');
        window.location.href = '/'; // Devolver al lobby
    }
    
    // Estado del juego
    let gameState = null;
    let currentPlayer = null;
    let myPlayerId = null;
    let diceAnimationInterval = null; // <-- AÑADE ESTA LÍNEA
    // ▼▼▼ AÑADE ESTAS LÍNEAS (BANDERAS PARA PENALIZACIÓN) ▼▼▼
    let isFoulPenaltyVisualizing = false;
    let penalizedPieceIdDuringFoul = null;
    let foulKillingPosition = -1; // Guardará la casilla donde estaba la ficha penalizada
    // ▲▲▲ FIN ▲▲▲

    // ▼▼▼ AÑADE ESTOS SELECTORES ▼▼▼
    const btnStartGame = document.getElementById('btn-start-game');
    const gamePotDisplay = document.getElementById('game-pot');
    const myDiceContainer = document.getElementById('player-dice-container-yellow'); // Ya existe
    // ▲▲▲ FIN DE LOS SELECTORES ▲▲▲

    // Constantes de los slots físicos del HTML
    // (El orden es el sentido horario desde la base del jugador local)
    const PHYSICAL_SLOTS = ['yellow', 'green', 'red', 'blue'];
    
    /**
     * Función de ayuda para rotar un array.
     * Mueve 'offset' elementos del principio al final.
     */
    function rotateArray(arr, offset) {
        if (!arr || arr.length === 0) return [];
        const validOffset = (offset % arr.length + arr.length) % arr.length; // Maneja offsets negativos
        return [...arr.slice(validOffset), ...arr.slice(0, validOffset)];
    }

    /**
     * Actualiza la caja de información de un jugador.
     * @param {string} slotColor - El color del slot físico ('yellow', 'green', 'red', 'blue').
     * @param {object} player - El objeto del jugador (o null si está vacío).
     */
    function updatePlayerInfoBox(slotColor, player) {
        const infoBox = document.getElementById(`player-info-box-${slotColor}`);
        if (!infoBox) return;

        if (player) {
            infoBox.style.visibility = 'visible';
            infoBox.querySelector('.player-name').textContent = player.playerName;
            const avatar = infoBox.querySelector('.player-avatar');
            avatar.src = player.avatar || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='; // Usa avatar o imagen transparente
        } else {
            infoBox.style.visibility = 'hidden';
            infoBox.querySelector('.player-name').textContent = `Jugador ${slotColor}`;
            infoBox.querySelector('.player-avatar').src = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
        }
    }
    
    /**
     * Renderiza el tablero, rotando la vista con CSS y actualizando las cajas de info.
     * @param {object} state - El estado completo del juego.
     */
    function renderLudoBoard(state) {
        console.log('Renderizando tablero de Ludo (CON ROTACIÓN CSS):', state);
        if (!state || !state.settings || !state.settings.colorMap || state.mySeatIndex == null || state.mySeatIndex === -1) {
            console.warn('Estado inválido o eres espectador, no se rota el tablero.');
            return;
        }

        // ▼▼▼ INICIO DE LA MODIFICACIÓN (LÓGICA CORREGIDA) ▼▼▼
        const { seats, mySeatIndex, settings } = state;

        // 1. Obtener el color del asiento físico en el que estoy
        const myColor = settings.colorMap[mySeatIndex];

        // 2. Calcular la rotación CSS basada en el ASIENTO FÍSICO (mySeatIndex),
        //    no en el color (que ahora es variable).
        // El objetivo es que MI asiento (mySeatIndex) siempre rote para
        // quedar en la posición del Asiento 0 (amarillo, abajo-derecha).
        let rotationDegrees = 0;

        switch (mySeatIndex) {
            case 0: // Estoy en el asiento 0 (Yellow / Abajo-Derecha)
                rotationDegrees = 0; 
                break;
            case 3: // Estoy en el asiento 3 (Blue / Arriba-Derecha)
                rotationDegrees = 90; // Gira 90deg para mover el slot Azul a la posición Amarilla
                break;
            case 2: // Estoy en el asiento 2 (Red / Arriba-Izquierda)
                rotationDegrees = 180; // Gira 180deg
                break;
            case 1: // Estoy en el asiento 1 (Green / Abajo-Izquierda)
                rotationDegrees = -90; // Gira -90deg
                break;
        }
        // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲

        // 3. Aplicar la rotación CSS SOLAMENTE al tablero
        //    (NO al contenedor, para que las cajas de info queden fijas)
        const boardElement = document.getElementById('ludo-board'); // <-- ID CAMBIADO
        if (boardElement) {
            boardElement.style.transform = `rotate(${rotationDegrees}deg)`;
            // (Opcional) Añadimos una transición suave
            boardElement.style.transition = 'transform 0.5s ease-out';
        } else {
            console.error('¡No se encontró #ludo-board!'); // <-- ID CAMBIADO
        }
        
        // 4. Rotar los datos de los jugadores para las cajas de info
        // (Esta lógica sigue siendo correcta: rota el array de asientos para que TU
        // información siempre se muestre en la caja física 'yellow' de abajo-derecha)
        const rotationOffset = mySeatIndex;
        const rotatedSeats = rotateArray(seats, rotationOffset);

        console.log(`Soy Asiento ${mySeatIndex} (Color ${myColor}). Rotando tablero ${rotationDegrees}deg.`);

        // 5. Aplicar los datos de los jugadores a los slots físicos (sin cambiar colores)
        for (let i = 0; i < PHYSICAL_SLOTS.length; i++) {
            const physicalSlot = PHYSICAL_SLOTS[i]; // 'yellow', 'green', 'red', 'blue'
            const player = rotatedSeats[i];         // El jugador que va en ese slot

            // Actualizar la info del jugador para este slot
            updatePlayerInfoBox(physicalSlot, player);
            
            // NO LLAMAMOS a updateBoardColors()
        }
    }

    // ▼▼▼ AÑADE ESTA NUEVA FUNCIÓN ▼▼▼
    /**
     * Dibuja las fichas que están en la base.
     * @param {object} piecesState - El objeto gameState.pieces del servidor.
     */
    function renderBasePieces(piecesState) {
        if (!piecesState) return;

        // Itera sobre cada color definido en el estado de las fichas
        for (const color in piecesState) {
            const container = document.getElementById(`base-pieces-${color}`);
            if (!container) continue; // Si el contenedor no existe, salta

            // 1. Limpia las fichas anteriores
            container.innerHTML = '';

            // 2. Filtra solo las fichas que están en la base
            const basePieces = piecesState[color].filter(piece => piece.state === 'base');

            // 3. Crea y añade los elementos de las fichas
            basePieces.forEach(piece => {
                const pieceElement = document.createElement('div');
                pieceElement.className = `ludo-piece in-base ${color}`;
                pieceElement.id = piece.id; // Asigna el ID (ej: "yellow-1")
                container.appendChild(pieceElement);
            });
        }
    }
    // ▲▲▲ FIN DE LA NUEVA FUNCIÓN ▲▲▲

    // ▼▼▼ AÑADE ESTAS TRES NUEVAS FUNCIONES ▼▼▼

    /**
     * Dibuja las fichas que están "activas" (en el tablero), mostrando solo una por color con contador.
     * @param {object} piecesState - El objeto gameState.pieces del servidor.
     */
    function renderActivePieces(piecesState) {
        if (!piecesState) return;

        // 1. Limpia todas las fichas activas antiguas
        document.querySelectorAll('.ludo-piece.active').forEach(p => p.remove());

        // 2. Contenedor para fichas en celdas SVG (meta)
        const svgPiecesContainer = document.getElementById('board-cells');
        const boardRect = svgPiecesContainer.getBoundingClientRect();

        // 3. Agrupa las fichas por posición Y LUEGO por color
        const piecesByPositionColor = {};
        for (const color in piecesState) {
            const activePieces = piecesState[color].filter(piece => piece.state === 'active');
            activePieces.forEach(piece => {
                const pos = piece.position;
                if (!piecesByPositionColor[pos]) {
                    piecesByPositionColor[pos] = {};
                }
                if (!piecesByPositionColor[pos][color]) {
                    piecesByPositionColor[pos][color] = [];
                }
                piecesByPositionColor[pos][color].push(piece);
            });
        }

        // ▼▼▼ INICIO: FORZAR VISUALIZACIÓN DURANTE FALTA ▼▼▼
        if (isFoulPenaltyVisualizing && penalizedPieceIdDuringFoul !== null && foulKillingPosition !== -1) {
            // Busca los datos originales de la ficha penalizada
            let penalizedPieceData = null;
            for (const c in piecesState) {
                const found = piecesState[c].find(p => p.id === penalizedPieceIdDuringFoul);
                if (found) {
                    penalizedPieceData = found;
                    break;
                }
            }

            if (penalizedPieceData) {
                // Encuentra la celda donde ESTABA la ficha (foulKillingPosition)
                const cellElement = document.querySelector(`[data-cell="${foulKillingPosition}"]`);
                if (cellElement) {
                    console.log(`[FALTA RENDER] Forzando visualización de ${penalizedPieceIdDuringFoul} en ${foulKillingPosition}`);
                    const isSvgCell = !(cellElement.tagName.toLowerCase() === 'div' && cellElement.classList.contains('cell'));
                    const boardRect = svgPiecesContainer.getBoundingClientRect();

                    // Crea el elemento visual de la ficha
                    const pieceElement = document.createElement('div');
                    // IMPORTANTE: Usa el color de penalizedPieceData, NO el estado actual
                    // ▼▼▼ MODIFICADO: Usar clase LIME unificada ▼▼▼
                    pieceElement.className = `ludo-piece active ${penalizedPieceData.color} penalty-highlight-lime`; // Añade highlight lima directamente
                    // ▲▲▲ FIN MODIFICACIÓN ▲▲▲
                    pieceElement.id = penalizedPieceData.id;
                    pieceElement.style.pointerEvents = 'none'; // No debe ser clicable durante la falta

                    // Posiciona la ficha en la celda donde ocurrió la falta
                    if (!isSvgCell) {
                        // Celda DIV: Usa appendChild y deja que CSS centre (ignora offsets de apilamiento)
                        pieceElement.style.transform = `translate(-50%, -50%)`; // Centrado simple
                        cellElement.appendChild(pieceElement);
                    } else {
                        // Celda SVG: Posicionamiento absoluto centrado
                        const cellRect = cellElement.getBoundingClientRect();
                        pieceElement.style.position = 'absolute';
                        pieceElement.style.left = `${cellRect.left + (cellRect.width / 2) - boardRect.left}px`;
                        pieceElement.style.top = `${cellRect.top + (cellRect.height / 2) - boardRect.top}px`;
                        svgPiecesContainer.appendChild(pieceElement);
                    }
                }
            }
        }
        // ▲▲▲ FIN: FORZAR VISUALIZACIÓN DURANTE FALTA ▲▲▲

        // 4. Itera sobre las posiciones ocupadas
        for (const position in piecesByPositionColor) {
            const colorsInCell = piecesByPositionColor[position]; // Objeto { yellow: [...], blue: [...] }
            const cell = document.querySelector(`[data-cell="${position}"]`);

            if (!cell) {
                console.warn(`No se encontró la celda [data-cell="${position}"]`);
                continue;
            }

            const isSvgCell = !(cell.tagName.toLowerCase() === 'div' && cell.classList.contains('cell'));

            // ▼▼▼ LÓGICA DE APILAMIENTO 2x2 ▼▼▼
            // Contamos cuántos colores DIFERENTES hay en esta celda
            const totalColorsInCell = Object.keys(colorsInCell).length;
            let pieceIndexInCell = 0; // Contador para posicionar diferentes colores
            // ▲▲▲ FIN LÓGICA APILAMIENTO ▲▲▲

            // 5. Itera sobre cada color DENTRO de la celda
            for (const color in colorsInCell) {
                const piecesOfColorInCell = colorsInCell[color];
                const totalCount = piecesOfColorInCell.length; // Número total de fichas de este color

                // 6. Dibuja solo la PRIMERA ficha
                const pieceToDraw = piecesOfColorInCell[0];
                if (!pieceToDraw) continue;

                // 7. Crea el elemento de la ficha
                const pieceElement = document.createElement('div');
                pieceElement.className = `ludo-piece active ${pieceToDraw.color}`;
                pieceElement.id = pieceToDraw.id;

                // ▼▼▼ LÓGICA DE APILAMIENTO 2x2 (Aplicar clase CSS) ▼▼▼
                // Si hay más de un color, añade la clase 'stacked' para reducir su tamaño
                if (totalColorsInCell > 1) {
                    pieceElement.classList.add('stacked');
                }
                // ▲▲▲ FIN LÓGICA APILAMIENTO ▲▲▲

                // 8. Añade contador si hay más de 1 ficha (del mismo color)
                if (totalCount > 1) {
                    const counter = document.createElement('span');
                    counter.className = 'piece-stack-counter';
                    counter.textContent = totalCount;
                    pieceElement.appendChild(counter);
                }

                // ▼▼▼ INICIO LÓGICA DE OFFSET (CON ORIENTACIÓN) ▼▼▼
                const basePieceSize = (boardRect.width / 15 * 0.45);
                let offsetX = 0;
                let offsetY = 0;

                // Solo aplicamos offset si hay múltiples colores
                if (totalColorsInCell > 1) {

                    // 1. Determinar la orientación de la celda
                    // Por defecto es 'horizontal' (caminos izq/der)
                    let orientation = 'horizontal'; 

                    // Solo las celdas DIV (no-SVG) pueden ser seguras y apilarse
                    if (!isSvgCell) { 
                        const parentPath = cell.closest('.path');
                        // Si el DIV padre es 'path-vertical' (caminos sup/inf)
                        if (parentPath && parentPath.classList.contains('path-vertical')) {
                            orientation = 'vertical';
                        }
                    }

                    // 2. Aplicar offset según el número de colores y la orientación
                    // ▼▼▼ MODIFICA ESTA LÍNEA ▼▼▼
                    const offsetAmount = basePieceSize * 0.55; // Aumentado desde 0.4
                    // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
                    const outerMultiplier = 1.65; // Aumentado desde 1.5

                    switch (totalColorsInCell) {

                        case 2: // Dividir en 2
                            // ▼▼▼ LÓGICA INVERTIDA (CORREGIDA) ▼▼▼
                            if (orientation === 'vertical') { 
                                // Celda Vertical: Dividir Verticalmente (Izquierda / Derecha)
                                offsetX = (pieceIndexInCell === 0) ? -offsetAmount : offsetAmount;
                                offsetY = 0;
                            } else { 
                                // Celda Horizontal: Dividir Horizontalmente (Arriba / Abajo)
                                offsetX = 0;
                                offsetY = (pieceIndexInCell === 0) ? -offsetAmount : offsetAmount;
                            }
                            // ▲▲▲ FIN DE LA CORRECCIÓN ▲▲▲
                            break;

                        case 3: // Dividir en 3
                            if (orientation === 'vertical') {
                                // Celda Vertical: Izquierda, Centro, Derecha
                                // ▼▼▼ MODIFICA ESTAS LÍNEAS ▼▼▼
                                if (pieceIndexInCell === 0) offsetX = -offsetAmount * outerMultiplier; // Izquierda
                                else if (pieceIndexInCell === 1) offsetX = 0;             // Centro
                                else offsetX = offsetAmount * outerMultiplier;             // Derecha
                                // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
                                offsetY = 0;
                            } else {
                                // Celda Horizontal: Arriba, Centro, Abajo
                                offsetX = 0;
                                // ▼▼▼ MODIFICA ESTAS LÍNEAS ▼▼▼
                                if (pieceIndexInCell === 0) offsetY = -offsetAmount * outerMultiplier; // Arriba
                                else if (pieceIndexInCell === 1) offsetY = 0;             // Centro
                                else offsetY = offsetAmount * outerMultiplier;             // Abajo
                                // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
                            }
                            break;

                        case 4: // Dividir en 4 (Cuadrícula 2x2) - Esta es simétrica
                        default:
                            if (pieceIndexInCell === 0) { // Arriba-Izquierda
                                offsetX = -offsetAmount; offsetY = -offsetAmount;
                            } else if (pieceIndexInCell === 1) { // Arriba-Derecha
                                offsetX = offsetAmount;  offsetY = -offsetAmount;
                            } else if (pieceIndexInCell === 2) { // Abajo-Izquierda
                                offsetX = -offsetAmount; offsetY = offsetAmount;
                            } else { // Abajo-Derecha
                                offsetX = offsetAmount;  offsetY = offsetAmount;
                            }
                            break;
                    }
                }
                // Si solo hay un color (totalColorsInCell === 1), offsetX y offsetY
                // permanecen en 0, logrando el centrado perfecto.
                // ▲▲▲ FIN LÓGICA DE OFFSET ▲▲▲

                // 9. Decide dónde añadir la ficha
                if (!isSvgCell) {
                    // Celda de camino normal (DIV)
                    // El CSS base (.ludo-piece.active) se encarga del 'transform: translate(-50%, -50%)'.
                    // Nosotros solo añadimos el offset ADICIONAL si es necesario.
                    if (totalColorsInCell > 1) {
                        pieceElement.style.transform = `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px))`;
                    }
                    // Si (totalColorsInCell === 1), no se aplica transform aquí y usa el default del CSS.
                    cell.appendChild(pieceElement);

                } else {
                    // Celda SVG: Posicionamiento absoluto
                    const cellRect = cell.getBoundingClientRect();

                    pieceElement.style.position = 'absolute';
                    // Esta es la lógica de centrado "perfecto" (que arreglamos antes)
                    // y ahora le SUMAMOS el offset (que será 0 si solo hay un color)
                    pieceElement.style.left = `${cellRect.left + (cellRect.width / 2) - boardRect.left + offsetX}px`;
                    pieceElement.style.top = `${cellRect.top + (cellRect.height / 2) - boardRect.top + offsetY}px`;

                    svgPiecesContainer.appendChild(pieceElement);
                }

                pieceIndexInCell++; // Incrementa el contador de colores
            }
        }
    }

    /**
     * Resalta las piezas que el jugador actual puede mover.
     */
    function updateClickablePieces() {
        if (!gameState || !gameState.gameState || !gameState.gameState.turn) return;

        const myColor = gameState.settings.colorMap[gameState.mySeatIndex];
        const turnData = gameState.gameState.turn;
        
        // ▼▼▼ AÑADE ESTE LOG ▼▼▼
        console.log(`updateClickablePieces - Dados actuales según gameState: ${turnData.dice.join(', ')}`);
        // ▲▲▲ FIN LOG ▲▲▲

        // 1. Limpiar todos los 'clickable' y listeners antiguos Y el dataset
        document.querySelectorAll('.ludo-piece').forEach(el => { // Selecciona TODAS las fichas para limpiar dataset
            el.classList.remove('clickable');
            el.onclick = null; // Elimina el listener anterior
            el.dataset.possibleMoves = '[]'; // Limpiar datos viejos
        });

        // 2. Si no es mi turno de mover, no hacer nada
        if (gameState.gameState.turn.playerIndex !== gameState.mySeatIndex || turnData.canRoll) {
            return;
        }

        // 3. Iterar sobre los movimientos posibles que envió el servidor
        turnData.possibleMoves.forEach(move => {
            // ▼▼▼ BLOQUE COMENTADO (SALIDA AUTOMÁTICA CON DOBLES) ▼▼▼
            /*
            if (move.type === 'move_from_base') {
                // Hacer clicables TODAS mis fichas en base
                const basePieces = document.querySelectorAll(`.ludo-piece.in-base.${myColor}`);
                basePieces.forEach(pieceEl => {
                    pieceEl.classList.add('clickable');
                    pieceEl.onclick = () => {
                        // Al hacer clic, enviamos el ID de esta ficha específica
                        socket.emit('ludoMovePiece', {
                            roomId,
                            move: { type: 'move_from_base', pieceId: pieceEl.id }
                        });
                    };
                });
            }
            */
            // ▲▲▲ FIN DEL BLOQUE COMENTADO ▲▲▲

            // ▼▼▼ BLOQUE ACTUALIZADO PARA ELECCIÓN DE DADO ▼▼▼
            if (move.type === 'move_active_piece') {
                const pieceEl = document.getElementById(move.pieceId);
                if (pieceEl) {
                    pieceEl.classList.add('clickable'); // Siempre la hacemos clicable

                    // ▼▼▼ AÑADE ESTA LIMPIEZA EXPLÍCITA ▼▼▼
                    // Si es la primera vez que añadimos un movimiento a esta ficha en este turno, limpiamos datos viejos.
                    if (!pieceEl.dataset.possibleMoves || pieceEl.dataset.possibleMoves === '[]') {
                        pieceEl.dataset.possibleMoves = '[]'; // Asegura que esté vacío antes de añadir
                    }
                    // ▲▲▲ FIN LIMPIEZA ▲▲▲

                    // Guardamos TODOS los movimientos posibles para esta ficha
                    let currentMoves = pieceEl.dataset.possibleMoves ? JSON.parse(pieceEl.dataset.possibleMoves) : [];
                    // Evita duplicados (por si acaso)
                    if (!currentMoves.some(m => m.dice === move.diceValue)) {
                        currentMoves.push({ dice: move.diceValue, target: move.targetPosition });
                    }
                    pieceEl.dataset.possibleMoves = JSON.stringify(currentMoves);

                    // Asigna el handler de clic UNA SOLA VEZ
                    if (!pieceEl.onclick) {
                        pieceEl.onclick = handlePieceClick;
                    }
                }
            }
            // ▲▲▲ FIN DEL BLOQUE ACTUALIZADO ▲▲▲
        });
        console.log("Piezas clicables actualizadas."); // Log para depuración
    }

    /**
     * Maneja el clic en una ficha activa y muestra opciones si hay múltiples dados.
     */
    function handlePieceClick(event) {
        const pieceEl = event.currentTarget;
        const pieceId = pieceEl.id;
        // Obtenemos los posibles movimientos calculados PREVIAMENTE por updateClickablePieces
        const potentialMovesDataString = pieceEl.dataset.possibleMoves || '[]';

        // ¡IMPORTANTE! Obtenemos el estado ACTUAL del turno desde gameState
        if (!gameState || !gameState.gameState || !gameState.gameState.turn) {
            console.error("handlePieceClick: Estado de turno no disponible.");
            return;
        }
        const currentTurnData = gameState.gameState.turn;
        const availableDice = currentTurnData.moves || []; // Dados realmente disponibles AHORA

        console.log(`--- handlePieceClick para ${pieceId} ---`);
        console.log("Datos crudos del dataset (potential):", potentialMovesDataString);
        console.log("Dados restantes AHORA (availableDice):", availableDice);

        // Limpiar popups anteriores
        document.querySelectorAll('.dice-choice-popup').forEach(p => p.remove());

        let potentialMoves = [];
        try {
            potentialMoves = JSON.parse(potentialMovesDataString);
        } catch (e) {
            console.error("Error al parsear potentialMoves:", e);
            return;
        }

        if (potentialMoves.length === 0 || availableDice.length === 0) {
             console.warn(`Clic en ${pieceId}, pero no hay movimientos potenciales o dados disponibles.`);
             return;
        }

        // *** CORRECCIÓN CLAVE: Filtra los movimientos potenciales USANDO los dados disponibles AHORA ***
        // ▼▼▼ BLOQUE REEMPLAZADO ▼▼▼
        const validOptions = [];
        potentialMoves.forEach(move => {
            // Comprobar movimiento de SUMA primero
            if (move.dice > 6) { // ¿Es potencialmente un movimiento de suma?
                // Comprobar si AMBOS dados originales aún están disponibles Y su suma coincide
                if (availableDice.length === 2 && (availableDice[0] + availableDice[1] === move.dice)) {
                    validOptions.push(move);
                }
            }
            // Comprobar movimiento de dado INDIVIDUAL
            else if (availableDice.includes(move.dice)) {
                // Comprobar si este movimiento no está ya cubierto por una opción de suma añadida arriba
                // (Evita mostrar "Mover 4" y "Mover 3" si "Mover 7" también es válido)
                // Sin embargo, permitamos mostrar individuales incluso si la suma es posible,
                // ya que el usuario podría querer dividir movimientos de forma diferente más tarde.
                validOptions.push(move);
            }
        });
        // Eliminar posibles duplicados si se añadió un movimiento individual después de su par de suma
        // (p. ej., si se añadió la suma 7, y más tarde se añadió el individual 4) - Esto es complejo, mantengámoslo simple por ahora y permitamos duplicados en el popup si es necesario. Podría necesitarse un enfoque mejor si aparecen duplicados.
        // Por ahora, solo asegurémonos de que se consideren todas las opciones válidas basadas en availableDice.
        // El filtro más simple que coincide más cercanamente con la lógica anterior:
        const simpleValidOptions = potentialMoves.filter(move => {
            // Comprueba si es un movimiento de dado individual Y ese dado está disponible
            const isIndividualAvailable = (move.dice <= 6 && availableDice.includes(move.dice));

            // Comprueba si es un movimiento de suma Y ambos dados necesarios para la suma están disponibles
            // ▼▼▼ MODIFICA ESTA LÍNEA ▼▼▼
            const isSumAvailable = (
                /* move.dice > 6 && */ // <-- ELIMINADO
                availableDice.length === 2 && // ¿Quedan exactamente dos dados?
                availableDice[0] + availableDice[1] === move.dice // ¿Suman lo requerido?
            );
            // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
            return isIndividualAvailable || isSumAvailable; // Incluir si cualquiera de las condiciones es verdadera
        });
        // ▲▲▲ FIN DEL BLOQUE REEMPLAZADO ▲▲▲

        // Usar el filtro más simple que es menos propenso a errores:
        const finalValidOptions = simpleValidOptions; // Seguir usando el filtro fiable por ahora

        console.log("Opciones válidas AHORA (finalValidOptions):", finalValidOptions);

        if (finalValidOptions.length === 0) {
             console.warn(`Clic en ${pieceId}, pero ninguna opción coincide con los dados restantes: ${availableDice}`);
             return;
        }

        if (finalValidOptions.length === 1) {
            // Solo hay una opción válida, la envía directamente
            const chosenMove = finalValidOptions[0];
            console.log(`🖱️ Ficha ${pieceId} clicada. Enviando único movimiento válido con dado: ${chosenMove.dice}`);
            sendMoveToServer(pieceId, chosenMove.dice); // Usamos función auxiliar
        } else {
            // Hay múltiples opciones válidas, muestra el popup
            console.log("Creando popup para elegir dado...");
            createDiceChoicePopup(pieceEl, finalValidOptions); // Usamos función auxiliar
        }
    }

    /**
     * Envía el movimiento elegido al servidor.
     * @param {string} pieceId - ID de la ficha movida.
     * @param {number} diceValue - Valor del dado (o suma) usado.
     */
    function sendMoveToServer(pieceId, diceValue) {
        // Limpiar popups por si acaso
        document.querySelectorAll('.dice-choice-popup').forEach(p => p.remove());
        // Limpiar dataset de la ficha movida
        const pieceEl = document.getElementById(pieceId);
        if (pieceEl) pieceEl.dataset.possibleMoves = '[]';

        console.log(`-> Enviando ludoMovePiece al servidor: ${pieceId} con ${diceValue}`);
        socket.emit('ludoMovePiece', {
            roomId,
            move: { type: 'move_active_piece', pieceId: pieceId, diceValue: diceValue }
        });
    }

    /**
     * Crea y muestra el popup para elegir un dado.
     * @param {HTMLElement} pieceElement - El elemento de la ficha clicada.
     * @param {Array} validOptions - Las opciones de movimiento válidas [{dice: number, target: number}, ...].
     */
    function createDiceChoicePopup(pieceElement, validOptions) {
        const popup = document.createElement('div');
        popup.className = 'dice-choice-popup';

        validOptions.forEach(moveOption => {
            const btn = document.createElement('button');
            btn.textContent = `Mover ${moveOption.dice}`;
            btn.onclick = (e) => {
                e.stopPropagation();
                console.log(`Botón '${moveOption.dice}' presionado para ${pieceElement.id}.`);
                sendMoveToServer(pieceElement.id, moveOption.dice); // Llama a la función auxiliar
            };
            popup.appendChild(btn);
        });

        // Botón Cancelar
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = 'X';
        cancelBtn.style.marginLeft = '5px';
        cancelBtn.style.background = '#e74c3c';
        cancelBtn.onclick = (e) => { e.stopPropagation(); popup.remove(); };
        popup.appendChild(cancelBtn);

        // Lógica de Posicionamiento (la última versión que implementamos)
        const parentCell = pieceElement.closest('.path .cell, .svg-cell');
        const boardContainer = document.getElementById('ludo-board-container') || document.body;
        const boardRect = boardContainer.getBoundingClientRect();

        if (parentCell) {
            const cellRect = parentCell.getBoundingClientRect();
            popup.style.position = 'absolute';
            popup.style.left = `${cellRect.left + cellRect.width / 2 - boardRect.left}px`;
            popup.style.top = `${cellRect.top - boardRect.top - 10}px`;
            popup.style.transform = 'translateX(-50%)';
            popup.style.zIndex = '100';
            popup.style.whiteSpace = 'nowrap';
            boardContainer.appendChild(popup);
            console.log("Popup añadido a boardContainer:", boardContainer);
        } else {
             console.error("¡ERROR! No se pudo encontrar la celda padre para posicionar el popup.");
             // Fallback: Añadir al body (posición puede ser incorrecta)
             document.body.appendChild(popup);
             popup.style.position = 'fixed';
             const rect = pieceElement.getBoundingClientRect();
             popup.style.left = `${rect.left + rect.width / 2}px`;
             popup.style.top = `${rect.top - 30}px`;
             popup.style.transform = 'translateX(-50%)';
             popup.style.zIndex = '100';
             console.log("Popup añadido al body como fallback.");
        }
    }

    /**
     * Anima el movimiento de una ficha paso a paso (VERSIÓN ROBUSTA FINAL).
     * @param {string} pieceId - ID del elemento de la ficha.
     * @param {Array<number>} pathCells - Array con los números de las celdas del camino.
     * @param {number} durationPerStep - Duración en ms para cada salto.
     */
    async function animatePieceStep(pieceId, pathCells, durationPerStep = 150) {
        const pieceElement = document.getElementById(pieceId);
        
        // 1. OBTENER LA CAPA DE ANIMACIÓN (#board-cells)
        const svgPiecesContainer = document.getElementById('board-cells');
        
        if (!pieceElement || pathCells.length === 0 || !svgPiecesContainer) {
            console.warn(`🎬 Animación cancelada para ${pieceId} (Ficha o capa no encontrada)`);
            return;
        }

        console.log(`🎬 Animando ${pieceId} por ruta: ${pathCells.join(' -> ')}`);

        // --- INICIO DE LA CORRECCIÓN ---
        
        // 2. OBTENER EL RECTÁNGULO DEL CONTENEDOR DEL TABLERO (NUESTRO 'PUNTO 0,0')
        // Usamos #ludo-board-container porque #board-cells está posicionado relativo a él
        const boardContainer = document.getElementById('ludo-board-container');
        if (!boardContainer) {
            console.error('No se encontró #ludo-board-container');
            return;
        }
        const containerRect = boardContainer.getBoundingClientRect();

        // 3. ¡IMPORTANTE! OBTENER LA CELDA DONDE ESTÁ LA FICHA ACTUALMENTE
        // Buscamos la celda padre de la ficha (puede ser .cell o .svg-cell)
        const currentCell = pieceElement.closest('[data-cell]');
        
        let initialLeft = 0;
        let initialTop = 0;
        
        if (currentCell) {
            // Si encontramos la celda actual, calculamos la posición desde ella
            const cellRect = currentCell.getBoundingClientRect();
            const pieceSizeW = pieceElement.offsetWidth || (containerRect.width / 15 * 0.45);
            const pieceSizeH = pieceElement.offsetHeight || (containerRect.width / 15 * 0.45);
            
            // El transform del CSS se encarga de restar la mitad del tamaño
            initialLeft = (cellRect.left + cellRect.width / 2) - containerRect.left;
            initialTop = (cellRect.top + cellRect.height / 2) - containerRect.top;
            
            console.log(`🎯 Ficha ${pieceId} está en celda ${currentCell.getAttribute('data-cell')}. Pos inicial: (${initialLeft.toFixed(2)}, ${initialTop.toFixed(2)})`);
        } else {
            // Fallback: usar la posición actual de la ficha
            const startRect = pieceElement.getBoundingClientRect();
            const pieceSizeW = pieceElement.offsetWidth;
            const pieceSizeH = pieceElement.offsetHeight;
            // El transform del CSS se encarga de restar la mitad del tamaño
            initialLeft = (startRect.left + startRect.width / 2) - containerRect.left;
            initialTop = (startRect.top + startRect.height / 2) - containerRect.top;
            
            console.warn(`⚠️ No se encontró celda padre para ${pieceId}. Usando posición de la ficha.`);
        }

        // 4. AHORA SÍ, MOVER LA FICHA A LA CAPA DE ANIMACIÓN
        svgPiecesContainer.appendChild(pieceElement); 
        
        // 5. APLICAR ESTILOS Y ¡LA POSICIÓN INICIAL! (ESTO EVITA EL SALTO A LA CASILLA 5)
        pieceElement.style.position = 'absolute';
        pieceElement.style.zIndex = '50';
        pieceElement.style.left = `${initialLeft}px`; // <-- FIJA LA POSICIÓN INICIAL
        pieceElement.style.top = `${initialTop}px`;   // <-- FIJA LA POSICIÓN INICIAL
        
        // --- FIN DE LA CORRECCIÓN ---

        // Forzar al navegador a aplicar la posición inicial ANTES del primer salto
        await new Promise(resolve => setTimeout(resolve, 10)); // Pequeña espera (10ms)

        // 7. BUCLE DE ANIMACIÓN (PASO A PASO)
        for (let i = 0; i < pathCells.length; i++) {
            const cellNumber = pathCells[i];
            
            // BUSCAR LA CELDA DE DESTINO (sea div o svg)
            const cellElement = document.querySelector(`[data-cell="${cellNumber}"]`);
            
            if (!cellElement) {
                console.warn(`Animación: No se encontró [data-cell="${cellNumber}"]`);
                continue;
            }

            // OBTENER RECTÁNGULO DE LA CELDA DE DESTINO
            const cellRect = cellElement.getBoundingClientRect();
            
            // Recalculamos el tamaño por si acaso
            const currentPieceSizeW = pieceElement.offsetWidth || (containerRect.width / 15 * 0.45);
            const currentPieceSizeH = pieceElement.offsetHeight || (containerRect.width / 15 * 0.45);

            // CALCULAR EL CENTRO DE LA CELDA (relativo al containerRect)
            // El transform del CSS se encarga de restar la mitad del tamaño
            const targetLeft = (cellRect.left + cellRect.width / 2) - containerRect.left;
            const targetTop = (cellRect.top + cellRect.height / 2) - containerRect.top;

            // APLICAR LA NUEVA POSICIÓN
            pieceElement.style.left = `${targetLeft}px`;
            pieceElement.style.top = `${targetTop}px`;

            // ESPERAR para el efecto de salto
            await new Promise(resolve => setTimeout(resolve, durationPerStep));
        }

        // 8. LIMPIAR LA FICHA ANIMADA
        // La eliminamos para que 'renderActivePieces' la redibuje correctamente
        pieceElement.remove();

        console.log(`✅ Animación terminada y ${pieceId} eliminado (listo para redibujar).`);
    }

    /**
     * Actualiza la UI de los dados y brillos de turno.
     */
    function updateTurnUI() {
        if (!gameState || !gameState.gameState || !gameState.gameState.turn) {
            console.warn("updateTurnUI: gameState o turn no disponibles."); // Log de advertencia
            return;
        }

        const turn = gameState.gameState.turn;
        const myTurn = (turn.playerIndex === gameState.mySeatIndex);

        // ▼▼▼ AÑADE ESTOS LOGS ▼▼▼
        console.log(`--- updateTurnUI ---`);
        console.log(`Es mi turno (myTurn): ${myTurn} (Índice Turno: ${turn.playerIndex}, Mi Índice: ${gameState.mySeatIndex})`);
        console.log(`Puedo tirar (turn.canRoll): ${turn.canRoll}`);
        // ▲▲▲ FIN LOGS ▲▲▲

        // Actualizar dados
        if (myDiceContainer) {
            if (myTurn && turn.canRoll) {
                console.log("✅ Habilitando dados (pointerEvents = 'auto')"); // Log de éxito
                myDiceContainer.style.pointerEvents = 'auto'; // Habilitar mis dados
            } else {
                console.log("❌ Deshabilitando dados (pointerEvents = 'none')"); // Log de fallo
                myDiceContainer.style.pointerEvents = 'none'; // Deshabilitar mis dados
            }
        } else {
            console.warn("updateTurnUI: myDiceContainer no encontrado."); // Log de advertencia
        }

        // TODO: Actualizar brillo de turno (se hace en updateTurnGlow)
    }

    /**
     * Actualiza el brillo visual para indicar de quién es el turno.
     * @param {number} currentPlayerIndex - El índice del asiento (0-3) del jugador actual.
     */
    function updateTurnGlow(currentPlayerIndex) {
        // Si el juego no ha empezado o no hay índice, quitar todos los brillos
        if (!gameState || currentPlayerIndex < 0 || currentPlayerIndex >= gameState.seats.length) { 
            document.querySelectorAll('.player-info-box.current-turn-glow').forEach(el => {
                el.classList.remove('current-turn-glow');
            });
            return;
        }

        const mySeatIndex = gameState.mySeatIndex;
        // Si soy espectador (mySeatIndex es -1), no aplico brillo relativo
        if (mySeatIndex === -1) {
            // Podríamos intentar mostrar el brillo en el color real, pero es más complejo
            // Por ahora, los espectadores no ven el brillo.
             document.querySelectorAll('.player-info-box.current-turn-glow').forEach(el => {
                el.classList.remove('current-turn-glow');
            });
            return;
        }

        const totalSeats = gameState.seats.length; // Usualmente 4

        // ▼▼▼ LÓGICA CORREGIDA ▼▼▼
        // 1. Calcular la diferencia de asientos (en sentido horario) desde MI asiento
        //    hasta el asiento del jugador actual.
        //    Ej: Si yo soy Asiento 3 (Azul) y el turno es del Asiento 1 (Verde):
        //        (1 - 3 + 4) % 4 = 2. La diferencia es 2.
        const seatDifference = (currentPlayerIndex - mySeatIndex + totalSeats) % totalSeats;

        // 2. Mapear esta diferencia al índice del slot físico:
        //    Diferencia 0 -> Mi slot ('yellow', índice 0)
        //    Diferencia 1 -> Slot a mi izquierda ('green', índice 1)
        //    Diferencia 2 -> Slot opuesto ('red', índice 2)
        //    Diferencia 3 -> Slot a mi derecha ('blue', índice 3)
        const physicalSlotIndex = seatDifference;

        // 3. Obtener el nombre del color del slot físico usando el array PHYSICAL_SLOTS
        const physicalSlotColor = PHYSICAL_SLOTS[physicalSlotIndex];
        // ▲▲▲ FIN DE LA LÓGICA CORREGIDA ▲▲▲

        // 4. Quitar el brillo de todas las cajas primero
        document.querySelectorAll('.player-info-box.current-turn-glow').forEach(el => {
            el.classList.remove('current-turn-glow');
        });

        // 5. Añadir el brillo SÓLO a la caja física correcta
        const targetInfoBox = document.getElementById(`player-info-box-${physicalSlotColor}`);
        if (targetInfoBox) {
            targetInfoBox.classList.add('current-turn-glow');
            console.log(`✨ Brillo de turno añadido a: ${physicalSlotColor} (Índice original: ${currentPlayerIndex}, Mi índice: ${mySeatIndex}, Diferencia: ${seatDifference})`);
        } else {
            console.warn(`No se encontró la caja de info para añadir brillo: player-info-box-${physicalSlotColor}`);
        }
    }
    // ▲▲▲ FIN DE LAS NUEVAS FUNCIONES ▲▲▲
    
    // 1. Unirse a la sala
    // ▼▼▼ BLOQUE MODIFICADO ▼▼▼
    const userId = sessionStorage.getItem('userId'); // <-- LÍNEA CAMBIADA
    if (!userId) {
        alert('Error: No se encontró el ID de usuario. Volviendo al lobby.');
        window.location.href = '/';
    } else {
        // Enviar el userId para la re-asociación
        socket.emit('joinLudoGame', { roomId, userId }); 
    }
    // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲
    
    // 3. Listeners del Servidor para el juego
    socket.on('ludoGameState', (state) => {
        console.log('Estado inicial del juego recibido:', state);
        gameState = state;
        myPlayerId = socket.id; // Asumimos que el ID del socket es el ID del jugador

        // ▼▼▼ BLOQUE MODIFICADO PARA ESPERAR AL TABLERO ▼▼▼
        /**
         * Intenta renderizar el tablero. Si el script de ludo.html
         * aún no ha terminado de generar las celdas, espera 100ms y reintenta.
         */
        function attemptRender() {
            if (window.ludoBoardGenerated) {
                // ¡El tablero está listo! Renderizamos.
                renderLudoBoard(state);
                renderBasePieces(state.gameState.pieces);
                renderActivePieces(state.gameState.pieces);
                updateTurnUI();
                updateTurnGlow(state.gameState.turn.playerIndex); // Actualizar brillo de turno

                // ▼▼▼ AÑADE ESTE BLOQUE ▼▼▼
                // Actualizar UI del juego (Bote, Botón de inicio)
                if (gamePotDisplay && state.gameState) {
                    gamePotDisplay.textContent = `${state.gameState.pot} ${state.settings.betCurrency || 'USD'}`;
                }

                // Mostrar botón de inicio SÓLO si soy el anfitrión Y el juego está en espera
                if (btnStartGame && state.mySeatIndex === state.settings.hostSeatIndex && state.state === 'waiting') {
                    btnStartGame.style.display = 'block';
                    // Habilitar/deshabilitar según el número de jugadores
                    const seatedPlayers = state.seats.filter(s => s !== null).length;
                    if (seatedPlayers >= 2) {
                        btnStartGame.disabled = false;
                        btnStartGame.textContent = 'Iniciar Juego';
                    } else {
                        btnStartGame.disabled = true;
                        btnStartGame.textContent = 'Esperando jugadores...';
                    }
                }
                // ▲▲▲ FIN DEL BLOQUE ▲▲▲
            } else {
                // El tablero aún no está listo, esperamos.
                console.warn('El tablero aún no se ha generado, esperando 100ms...');
                setTimeout(attemptRender, 100);
            }
        }
        
        // Inicia el primer intento de renderizado
        attemptRender();
        // ▲▲▲ FIN DEL BLOQUE MODIFICADO ▲▲▲
    });
    
    // ▼▼▼ AÑADE ESTE NUEVO LISTENER ▼▼▼
    socket.on('playerJoined', (room) => {
        if (!room || !room.seats || !gameState) {
            console.warn('Se recibió un evento playerJoined inválido o sin estado de juego.');
            return;
        }
        
        console.log('Un jugador se ha unido. Actualizando asientos:', room.seats);
        
        // 1. Actualiza el estado de los asientos en tu gameState local
        gameState.seats = room.seats;
        
        // 2. Vuelve a renderizar el tablero para mostrar al nuevo jugador
        renderLudoBoard(gameState);

        // ▼▼▼ AÑADE ESTE BLOQUE ▼▼▼
        // Actualizar botón de inicio para el anfitrión
        if (btnStartGame && gameState.mySeatIndex === gameState.settings.hostSeatIndex && gameState.state === 'waiting') {
            btnStartGame.style.display = 'block';
            const seatedPlayers = gameState.seats.filter(s => s !== null).length;
            if (seatedPlayers >= 2) {
                btnStartGame.disabled = false;
                btnStartGame.textContent = 'Iniciar Juego';
            } else {
                btnStartGame.disabled = true;
                btnStartGame.textContent = 'Esperando jugadores...';
            }
        }
        // ▲▲▲ FIN DEL BLOQUE ▲▲▲
    });
    // ▲▲▲ FIN DEL LISTENER AÑADIDO ▲▲▲
    
    // ▼▼▼ LISTENER REEMPLAZADO ▼▼▼
    socket.on('ludoGameStarted', (data) => {
        console.log('El juego de Ludo ha comenzado');

        // Actualizar el estado local
        gameState.gameState = data.gameState;
        gameState.seats = data.seats;
        gameState.state = 'playing';

        // Ocultar el botón de inicio
        if (btnStartGame) {
            btnStartGame.style.display = 'none';
        }

        // Actualizar el bote
        if (gamePotDisplay && gameState.gameState) {
            gamePotDisplay.textContent = `${gameState.gameState.pot} ${gameState.settings.betCurrency || 'USD'}`;
        }

        // Resaltar el turno del primer jugador
        updateTurnGlow(gameState.gameState.turn.playerIndex);

        // Habilitar los dados SÓLO SI es mi turno (soy el primer jugador)
        if (myDiceContainer && gameState.gameState.turn.playerIndex === gameState.mySeatIndex) {
            console.log('Es mi turno. Habilitando dados.');
            myDiceContainer.style.pointerEvents = 'auto';
            
            // ▼▼▼ AÑADE ESTAS LÍNEAS ▼▼▼
            // Los dados 3D ya están inicializados con setupDiceFaces
            // No necesitamos renderizar nada adicional
            // ▲▲▲ FIN DEL BLOQUE AÑADIDO ▲▲▲

        } else {
            myDiceContainer.style.pointerEvents = 'none';
        }
    });
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
    
    // ▼▼▼ LISTENER REEMPLAZADO ▼▼▼
    socket.on('ludoTurnChanged', (data) => {
        console.log(`Turno cambiado a: ${data.nextPlayerName} (Asiento ${data.nextPlayerIndex})`);
        
        // 1. Actualiza el estado del juego local con el que envió el servidor
        gameState.gameState = data.newGameState;
        
        // 2. Actualiza la UI del turno (habilitará/deshabilitará dados)
        updateTurnUI();
        
        // 3. Limpia cualquier resaltado de ficha del turno anterior
        updateClickablePieces(); 
        
        // 4. Actualizar brillo de turno visualmente
        updateTurnGlow(data.nextPlayerIndex); 
    });
    // ▲▲▲ FIN DEL REEMPLAZO ▲▲▲
    
    socket.on('ludoPieceMoved', (data) => {
        console.log('Pieza movida:', data);
        gameState = data.newState;
        renderLudoBoard(data.newState); // Re-renderizar
    });
    
    socket.on('gameChatUpdate', (data) => {
        addChatMessage(data.sender, data.text);
    });
    
    socket.on('ludoError', (data) => {
        alert(`Error: ${data.message}`);
    });

    socket.on('ludoGameOver', (data) => {
        console.log('Juego terminado. Ganador:', data.winnerName);
    
        // 1. Ocultar dados y controles de turno
        if (myDiceContainer) {
            myDiceContainer.style.pointerEvents = 'none';
        }
        // Quitar brillo de turno
        updateTurnGlow(-1); // -1 para limpiar todos
    
        // 2. Rellenar y mostrar el modal de fin de juego
        const modal = document.getElementById('ludo-game-over-modal');
        if (modal) {
            document.getElementById('ludo-game-over-title').textContent = `¡Ha ganado ${data.winnerName}!`;
            document.getElementById('ludo-winner-avatar').src = data.winnerAvatar || '';
            document.getElementById('ludo-winner-name').textContent = data.winnerName;
            document.getElementById('ludo-winnings-info').textContent = `Premio: ${data.winnings} ${gameState.settings.betCurrency || 'USD'}`;
            
            document.getElementById('btn-ludo-rematch').style.display = 'block';
            document.getElementById('btn-ludo-back-to-lobby').style.display = 'block';
            
            modal.style.display = 'flex';
        }
    });

    // --- Listeners para el modal de Fin de Juego ---
    const btnLobby = document.getElementById('btn-ludo-back-to-lobby');
    if (btnLobby) {
        btnLobby.onclick = () => { window.location.href = '/'; };
    }
    
    const btnRematch = document.getElementById('btn-ludo-rematch');
    if (btnRematch) {
        btnRematch.onclick = () => {
            // TODO: Implementar lógica de revancha (socket.emit('requestRematch'))
            alert('La revancha aún no está implementada.');
            btnRematch.disabled = true;
            btnRematch.textContent = 'Esperando...';
        };
    }

    // ▼▼▼ LISTENER PARA FALTA DE PENALIZACIÓN (SECUENCIA: RESALTADO → MODAL → MOVER) ▼▼▼
    socket.on('ludoFoulPenalty', (data) => {
        console.log("🚨 Recibido evento de FALTA:", data);
        const { penalizedPieceId, killingPieceId, playerColor, killingPiecePosition, targetKillPosition, targetPieceId } = data;

        // Guardar datos globales para la visualización forzada
        penalizedPieceIdDuringFoul = penalizedPieceId;
        foulKillingPosition = killingPiecePosition; // <-- GUARDAR POSICIÓN
        isFoulPenaltyVisualizing = true; // Activar bandera

        // Obtener elementos (igual que antes)
        const penalizedPieceEl = document.getElementById(penalizedPieceId);
        const killingPieceEl = document.getElementById(killingPieceId);
        const targetCellElement = document.querySelector(`[data-cell="${targetKillPosition}"]`);
        const targetPieceElement = targetPieceId ? document.getElementById(targetPieceId) : null;

        const modal = document.getElementById('foul-modal');
        const detailsEl = document.getElementById('foul-details');
        const acceptBtn = document.getElementById('btn-accept-foul');

        // 1. Aplicar Resaltados (Las clases CSS activarán la animación de 5s)
        console.log(`[FALTA VISUAL] Aplicando resaltados LIME... La ficha ${penalizedPieceId} debería permanecer visible.`);
        // (Asegúrate de que renderActivePieces se llame después para aplicar la visualización forzada)
        // Forzamos un re-render AHORA para que la lógica de visualización forzada actúe
        if (gameState && gameState.gameState) {
            renderActivePieces(gameState.gameState.pieces);
        }
        // Aplicar clases DE NUEVO por si el render las quitó (aunque no debería)
        // ▼▼▼ MODIFICADO: Usar clase LIME unificada ▼▼▼
        if (penalizedPieceEl) penalizedPieceEl.classList.add('penalty-highlight-lime');
        if (killingPieceEl) killingPieceEl.classList.add('penalty-highlight-lime');
        if (targetCellElement) targetCellElement.classList.add('target-kill-highlight');
        if (targetPieceElement) targetPieceElement.classList.add('penalty-highlight-lime');
        // ▲▲▲ FIN MODIFICACIÓN ▲▲▲


        // 2. DESPUÉS de 5 segundos: Quitar resaltados Y Mostrar modal
        setTimeout(() => {
            console.log("[FALTA VISUAL] Terminó resaltado de 5s.");

            // a) Quitar clases de resaltado (los elementos deberían seguir ahí)
            //    No usamos querySelectorAll para asegurarnos de quitar solo a los específicos
            // ▼▼▼ MODIFICADO: Quitar clase LIME unificada ▼▼▼
            if (penalizedPieceEl) penalizedPieceEl.classList.remove('penalty-highlight-lime');
            if (killingPieceEl) killingPieceEl.classList.remove('penalty-highlight-lime');
            if (targetCellElement) targetCellElement.classList.remove('target-kill-highlight');
            if (targetPieceElement) targetPieceElement.classList.remove('penalty-highlight-lime');
            // ▲▲▲ FIN MODIFICACIÓN ▲▲▲

            // b) Mostrar Modal (igual que antes)
            if (modal && detailsEl && acceptBtn) {
                console.log("[FALTA VISUAL] Mostrando modal.");
                detailsEl.innerHTML = `La ficha <strong>${killingPieceId}</strong> (en ${killingPiecePosition}) podía matar a <strong>${targetPieceId || 'una ficha'}</strong> en <strong>${targetKillPosition}</strong>.<br>La ficha <strong>${penalizedPieceId}</strong> vuelve a casa.`;
                modal.style.display = 'flex';

                acceptBtn.onclick = () => {
                    modal.style.display = 'none';
                    // c) Desactivar bandera y forzar re-render FINAL (ahora sí va a la base)
                    isFoulPenaltyVisualizing = false;
                    penalizedPieceIdDuringFoul = null;
                    foulKillingPosition = -1;

                    if (gameState && gameState.gameState) {
                        console.log(`[FALTA VISUAL] Modal aceptado. Forzando re-renderizado final (ficha a la base).`);
                        renderBasePieces(gameState.gameState.pieces);
                        renderActivePieces(gameState.gameState.pieces); // Ahora sí usará el state:'base'

                        // ▼▼▼ AÑADE ESTAS DOS LÍNEAS ▼▼▼
                        // Reactivar clics y UI según el estado actual del juego
                        updateClickablePieces();
                        updateTurnUI();
                        // ▲▲▲ FIN ▲▲▲
                    }
                };
            } else {
                 // Fallback
                 console.warn("[FALTA VISUAL] Modal no encontrado, limpiando bandera y re-renderizando.");
                 isFoulPenaltyVisualizing = false;
                 penalizedPieceIdDuringFoul = null;
                 foulKillingPosition = -1;
                 if (gameState && gameState.gameState) {
                     renderBasePieces(gameState.gameState.pieces);
                     renderActivePieces(gameState.gameState.pieces);
                     // ▼▼▼ AÑADE ESTAS DOS LÍNEAS ▼▼▼
                     updateClickablePieces();
                     updateTurnUI();
                     // ▲▲▲ FIN ▲▲▲
                 }
            }
        }, 5000); // 5 segundos

    });
    // ▲▲▲ FIN LISTENER DE FALTA ▲▲▲

    // ▼▼▼ AÑADE ESTE NUEVO LISTENER ▼▼▼
    socket.on('ludoGameStateUpdated', async (data) => { // Añade async
        
        // ▼▼▼ LOG AL INICIO ▼▼▼
        console.log(`[CLIENT MOVE RCV] Recibido ludoGameStateUpdated. newGameState.turn.moves: ${data.newGameState?.turn?.moves?.join(', ') || 'N/A'}`);
        // ▲▲▲ FIN LOG ▲▲▲
        console.log('Estado del juego actualizado:', data.moveInfo);

        // 1. Guarda el nuevo estado pero NO lo apliques aún
        const newGameState = data.newGameState;
        const moveInfo = data.moveInfo;

        // 2. ¿Hubo un movimiento de ficha activa con ruta? -> Animar
        if (moveInfo && moveInfo.type === 'move_active_piece' && moveInfo.movePath && moveInfo.movePath.length > 0) {
            // --- ELIMINADAS LAS LÍNEAS DE OPACIDAD ---
            // const finalCell = document.querySelector(`[data-cell="${moveInfo.newPosition}"]`);
            // if (finalCell) finalCell.style.opacity = '0';

             await animatePieceStep(moveInfo.pieceId, moveInfo.movePath); // Espera a que termine la animación

             // if (finalCell) finalCell.style.opacity = '1';
             // --- FIN ELIMINADAS ---
        }
        // Si fue 'auto_release_all', también podríamos animar, pero es más complejo

        // --- SOLO DESPUÉS de la animación (o si no hubo animación) ---
        // 3. Aplica el nuevo estado del juego local (CON PRECAUCIÓN)
        
        // Obtenemos el índice del turno que TENEMOS AHORA
        const currentTurnIndex = gameState.gameState.turn.playerIndex;
        // Obtenemos el índice del turno que VIENE EN EL MENSAJE
        const newTurnIndex = newGameState.turn.playerIndex;
        
        // Si el índice del turno del mensaje (newTurnIndex) es DIFERENTE al que ya tenemos (currentTurnIndex)
        // (p.ej., 'ludoTurnChanged' ya actualizó al jugador 2, pero este mensaje viejo del jugador 1 llegó tarde)
        // entonces, SOLO actualizamos las fichas, porque el estado del TURNO que tenemos es más nuevo.
        if (currentTurnIndex !== newTurnIndex) {
            console.warn(`[CLIENT RACE] Se ignoró la actualización de 'turn' (Actual: ${currentTurnIndex}, Recibido: ${newTurnIndex}). Solo se actualizan las fichas.`);
            // Solo actualizamos las piezas, ignoramos el 'turn' obsoleto
            gameState.gameState.pieces = newGameState.pieces; 
        } else {
            // El índice es el mismo, (o es el primer mensaje), actualizamos todo.
            console.log(`[CLIENT MOVE STORE] Actualizando gameState.turn... Moves AHORA: ${newGameState?.turn?.moves?.join(', ') || 'N/A'}`);
            // Actualización normal
            gameState.gameState = newGameState; 
        }

        // 4. Vuelve a dibujar TODO el tablero basado en el NUEVO estado
        renderBasePieces(gameState.gameState.pieces);
        renderActivePieces(gameState.gameState.pieces);

        // 5. Actualiza la UI del turno
        updateTurnUI();

        // 6. Limpia cualquier resaltado de ficha
        updateClickablePieces();
    });
    // ▲▲▲ FIN DEL LISTENER ACTUALIZADO ▲▲▲

    // ▼▼▼ AÑADE ESTE NUEVO LISTENER ▼▼▼
    let activeAnimationIntervals = {}; // Objeto para guardar los intervalos activos por jugador

    socket.on('ludoDiceRolling', (data) => {
        const { playerId, playerName } = data;
        console.log(`<- Recibido: ${playerName} (${playerId}) está lanzando dados.`);

        // Limpia cualquier animación anterior para este jugador (seguridad)
        if (activeAnimationIntervals[playerId]) {
            clearInterval(activeAnimationIntervals[playerId]);
        }

        // Encuentra los dados del jugador que está lanzando
        const { diceEl1, diceEl2 } = findDiceElementsForPlayer(playerId);

        if (diceEl1 && diceEl2) {
            // Inicia la animación y guarda el ID del intervalo
            activeAnimationIntervals[playerId] = animateDice(diceEl1, diceEl2);
        } else {
            console.warn(`No se encontraron los dados para animar para ${playerName}`);
        }
    });

    // --- Función de ayuda para encontrar dados (necesaria para 'ludoDiceRolling') ---
    function findDiceElementsForPlayer(playerId) {
        if (!gameState) return { diceEl1: null, diceEl2: null };

        const seatIndex = gameState.seats.findIndex(s => s && s.playerId === playerId);
        if (seatIndex === -1) return { diceEl1: null, diceEl2: null };

        const rotationOffset = gameState.mySeatIndex;
        const rotatedSeats = rotateArray(gameState.seats, rotationOffset);
        const physicalIndex = rotatedSeats.findIndex(s => s && s.playerId === playerId);
        if (physicalIndex === -1) return { diceEl1: null, diceEl2: null };

        const physicalSlot = PHYSICAL_SLOTS[physicalIndex];
        const diceEl1 = document.getElementById(`player-dice-${physicalSlot}-1`);
        const diceEl2 = document.getElementById(`player-dice-${physicalSlot}-2`);
        return { diceEl1, diceEl2 };
    }
    // ▲▲▲ FIN DEL LISTENER Y FUNCIÓN AUXILIAR ▲▲▲

    // 4. Eventos del Cliente (Clics)

    // --- INICIO: LÓGICA DE DADOS (INDIVIDUALES) ---

    // Debido a la rotación de la vista, TUS dados siempre están en el slot 'yellow'
    // myDiceContainer ya está declarado arriba
    const myDice1 = document.getElementById('player-dice-yellow-1');
    const myDice2 = document.getElementById('player-dice-yellow-2');

    /* ▼▼▼ FUNCIÓN ANTIGUA renderDice - COMENTADA (Ahora usamos dados cubo 3D) ▼▼▼
    /**
     * Dibuja los puntos en un dado según su valor (del 1 al 6)
     * @param {HTMLElement} diceElement - El div del dado
     * @param {number} value - El valor (1-6)
     *
    function renderDice(diceElement, value) {
        if (!diceElement) return;
        diceElement.innerHTML = ''; // Limpiar puntos anteriores
        diceElement.dataset.value = value;

        const dots = [];
        if (value === 1) dots.push(5); // Centro
        if (value === 2) dots.push(1, 9); // Esquinas opuestas
        if (value === 3) dots.push(1, 5, 9); // Diagonal
        if (value === 4) dots.push(1, 3, 7, 9); // 4 esquinas
        if (value === 5) dots.push(1, 3, 5, 7, 9); // 4 esquinas + centro
        if (value === 6) dots.push(1, 3, 4, 6, 7, 9); // 2 columnas de 3

        for (let i = 1; i <= 9; i++) {
            const dot = document.createElement('div');
            if (dots.includes(i)) {
                dot.className = 'dice-dot';
            }
            dot.style.gridArea = `${Math.ceil(i/3)} / ${((i-1)%3)+1}`;
            diceElement.appendChild(dot);
        }
    }
    ▲▲▲ FIN FUNCIÓN ANTIGUA ▲▲▲ */

    /**
     * Añade los puntos a las caras de un dado cubo 3D.
     * @param {HTMLElement} diceElement - El div del cubo (ej: myDice1).
     */
    function setupDiceFaces(diceElement) {
        if (!diceElement) return;
        const facesData = [
            { faceClass: 'front', value: 1, dots: ['p5'] },
            { faceClass: 'back', value: 6, dots: ['p1', 'p3', 'p4', 'p6', 'p7', 'p9'] },
            { faceClass: 'right', value: 3, dots: ['p1', 'p5', 'p9'] },
            { faceClass: 'left', value: 4, dots: ['p1', 'p3', 'p7', 'p9'] },
            { faceClass: 'top', value: 2, dots: ['p1', 'p9'] },
            { faceClass: 'bottom', value: 5, dots: ['p1', 'p3', 'p5', 'p7', 'p9'] }
        ];

        facesData.forEach(data => {
            const face = diceElement.querySelector(`.face.${data.faceClass}`);
            if (face) {
                face.innerHTML = ''; // Limpiar por si acaso
                face.dataset.value = data.value; // Guardar valor para referencia
                data.dots.forEach(dotClass => {
                    const dot = document.createElement('div');
                    dot.className = `dot ${dotClass}`;
                    face.appendChild(dot);
                });
            }
        });
    }

    // ▼▼▼ INICIALIZAR DADOS CUBO 3D ▼▼▼
    // Inicializar todos los dados (8 en total: 2 por cada color)
    const allDiceIds = [
        'player-dice-yellow-1', 'player-dice-yellow-2',
        'player-dice-green-1', 'player-dice-green-2',
        'player-dice-red-1', 'player-dice-red-2',
        'player-dice-blue-1', 'player-dice-blue-2'
    ];
    
    allDiceIds.forEach(diceId => {
        const diceElement = document.getElementById(diceId);
        if (diceElement) {
            setupDiceFaces(diceElement);
        }
    });
    // ▲▲▲ FIN INICIALIZACIÓN ▲▲▲

    /**
     * Inicia la animación de lanzamiento para un par de dados específico.
     * @param {HTMLElement} diceEl1 - El primer elemento del dado.
     * @param {HTMLElement} diceEl2 - El segundo elemento del dado.
     * @returns {number | null} - El ID del intervalo de animación, o null si falla.
     */
    function animateDice(diceEl1, diceEl2) {
        if (!diceEl1 || !diceEl2) {
            console.error("Error en animateDice: Elementos de dado no válidos.");
            return null;
        }
        console.log(`🎲 Iniciando animación para dados: ${diceEl1.id}, ${diceEl2.id}`);

        // Quitar transiciones para permitir cambios rápidos
        diceEl1.style.transition = 'none';
        diceEl2.style.transition = 'none';

        // Inicia el intervalo CON ROTACIONES ACUMULATIVAS PARA GIROS RÁPIDOS
        let rotationX1 = 0, rotationY1 = 0, rotationZ1 = 0;
        let rotationX2 = 0, rotationY2 = 0, rotationZ2 = 0;
        
        const intervalId = setInterval(() => {
            // Asegurarse de que los dados existen DENTRO del intervalo
            if (!document.body.contains(diceEl1) || !document.body.contains(diceEl2)) {
                console.error("Error dentro del intervalo: Elementos de dado desaparecieron.");
                clearInterval(intervalId);
                return;
            }

            // ▼▼▼ FUERZA 'transition: none' EN CADA PASO ▼▼▼
            // Asegura que no haya transición entre pasos rápidos
            diceEl1.style.transition = 'none';
            diceEl2.style.transition = 'none';

            // ▼▼▼ REDUCE LOS VALORES PARA GIROS MÁS LENTOS (aprox. 15 vueltas) ▼▼▼
            // Antes: Math.random() * 180 + 90 -> Promedio 180° por paso
            // Ahora: Math.random() * 138 + 60 -> Promedio ~129° por paso
            rotationX1 += Math.random() * 138 + 60; // Reducido
            rotationY1 += Math.random() * 138 + 60; // Reducido
            rotationZ1 += Math.random() * 138 + 60; // Reducido
            diceEl1.style.setProperty('transform', `rotateX(${rotationX1}deg) rotateY(${rotationY1}deg) rotateZ(${rotationZ1}deg)`, 'important');

            rotationX2 += Math.random() * 138 + 60; // Reducido
            rotationY2 += Math.random() * 138 + 60; // Reducido
            rotationZ2 += Math.random() * 138 + 60; // Reducido
            diceEl2.style.setProperty('transform', `rotateX(${rotationX2}deg) rotateY(${rotationY2}deg) rotateZ(${rotationZ2}deg)`, 'important');
            // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲

        }, 50); // Mantenemos el intervalo rápido (20 frames por segundo)

        console.log("Intervalo de animación iniciado con ID:", intervalId);
        return intervalId; // Devuelve el ID para poder detenerlo
    }
    
    /**
     * Función que se llama al hacer clic en mis dados
     */
    function handleRollClick() {
        console.log("🖱️ Clic en mis dados detectado (handleRollClick)");
        
        // Validar si es mi turno y puedo tirar
        if (!gameState || !gameState.gameState || !gameState.gameState.turn ||
            gameState.gameState.turn.playerIndex !== gameState.mySeatIndex ||
            !gameState.gameState.turn.canRoll)
        {
           console.warn("handleRollClick: Clic inválido (No es mi turno o no puedo tirar). Estado:", gameState?.gameState?.turn);
           // Restaura pointerEvents si se deshabilitó erróneamente
           if (myDiceContainer) myDiceContainer.style.pointerEvents = 'auto';
           return;
        }

        // Deshabilita los dados inmediatamente para evitar doble clic
        if (myDiceContainer) myDiceContainer.style.pointerEvents = 'none';

        // Solo emite la solicitud al servidor (YA NO llama a animateDice)
        socket.emit('ludoRollDice', { roomId });
        console.log("-> Enviando ludoRollDice al servidor");
    }

    // Asignar listeners a mis dados
    if (myDiceContainer) {
        // Habilitar/Deshabilitar mis dados (empezamos deshabilitados)
        myDiceContainer.style.pointerEvents = 'none'; 
        myDiceContainer.style.cursor = 'pointer';
        myDiceContainer.addEventListener('click', handleRollClick);
    }

    // ▼▼▼ AÑADE ESTE LISTENER ▼▼▼
    if (btnStartGame) {
        btnStartGame.addEventListener('click', () => {
            console.log('Enviando solicitud para iniciar el juego...');
            btnStartGame.disabled = true;
            btnStartGame.textContent = 'Iniciando...';
            socket.emit('ludoStartGame', { roomId });
        });
    }
    // ▲▲▲ FIN DEL LISTENER ▲▲▲
    
    // --- FIN: LÓGICA DE DADOS (INDIVIDUALES) ---

    // ▼▼▼ LISTENER DE DADOS ACTUALIZADO ▼▼▼
    socket.on('ludoDiceRolled', (data) => {
        // ▼▼▼ LOG AL INICIO ▼▼▼
        console.log(`[CLIENT DICE RCV] Recibido ludoDiceRolled. diceValues: ${data.diceValues.join(', ')}, turnData.moves: ${data.turnData?.moves?.join(', ') || 'N/A'}`);
        // ▲▲▲ FIN LOG ▲▲▲
        console.log(`<- Recibido [DADOS] ${data.playerName} sacó:`, data.diceValues);
        const { playerId, diceValues, isDouble } = data;

        // ▼▼▼ MODIFICA ESTA LÍNEA ▼▼▼
        const MIN_ANIMATION_TIME = 1000; // Cambiado a 1 segundo
        // ▲▲▲ FIN DE LA MODIFICACIÓN ▲▲▲

        setTimeout(() => {
            // ▼▼▼ DETENER ANIMACIÓN ESPECÍFICA PARA ESTE JUGADOR ▼▼▼
            // Detener la animación específica para este jugador
            if (activeAnimationIntervals[playerId]) {
                console.log(`⏹️ Deteniendo animación para ${playerId} (Intervalo: ${activeAnimationIntervals[playerId]})`);
                clearInterval(activeAnimationIntervals[playerId]);
                delete activeAnimationIntervals[playerId]; // Limpia la referencia
            } else {
                console.warn(`No se encontró intervalo de animación activo para detener para ${playerId}`);
            }
            // ▲▲▲ FIN DETENCIÓN ANIMACIÓN ▲▲▲

            // --- Procesamos el resultado ---
            if (!gameState) return;

            // Encuentra los dados del jugador que lanzó (USA LA FUNCIÓN AUXILIAR)
            const { diceEl1, diceEl2 } = findDiceElementsForPlayer(playerId);

            if (diceEl1 && diceEl2) {
                // ▼▼▼ INICIO: MODIFICACIÓN PARA QUITAR !important Y APLICAR FINAL ▼▼▼
                
                // 1. Quita CUALQUIER transform inline
                diceEl1.style.removeProperty('transform');
                diceEl2.style.removeProperty('transform');
                
                // 2. Restaura la transición CSS
                diceEl1.style.transition = 'transform 1s ease-out';
                diceEl2.style.transition = 'transform 1s ease-out';
                
                // 3. Aplica la rotación final (SIN !important)
                // ▼▼▼ CORRECCIÓN ROBUSTA ▼▼▼
                const rotations = {
                    1: 'rotateX(0deg) rotateY(0deg)',       // Frontal (cara 1)
                    6: 'rotateX(0deg) rotateY(180deg)',     // Trasera (cara 6)
                    
                    // Si el servidor pide un 3, mostramos la cara 'left' (que tiene 3 puntos)
                    3: 'rotateX(0deg) rotateY(-90deg)',     // Izquierda (AHORA ES 3)
                    
                    // Si el servidor pide un 4, mostramos la cara 'right' (que tiene 4 puntos)
                    4: 'rotateX(0deg) rotateY(90deg)',      // Derecha (AHORA ES 4)
                    
                    2: 'rotateX(-90deg) rotateY(0deg)',     // Arriba (cara 2)
                    5: 'rotateX(90deg) rotateY(0deg)'       // Abajo (cara 5)
                };
                // ▲▲▲ FIN DE LA CORRECCIÓN ▲▲▲
                diceEl1.style.transform = rotations[diceValues[0]] || rotations[1];
                diceEl2.style.transform = rotations[diceValues[1]] || rotations[1];
                
                // ▲▲▲ FIN: MODIFICACIÓN ▲▲▲
            }

            // Lógica de habilitación/turno
            const isMyRoll = (playerId === myPlayerId);
            if (isMyRoll) {
                // ▼▼▼ LOG ANTES DE ACTUALIZAR ▼▼▼
                console.log(`[CLIENT DICE STORE] Actualizando gameState.turn con turnData recibido. Moves ANTES: ${gameState?.gameState?.turn?.moves?.join(', ') || 'N/A'}. Moves AHORA: ${data.turnData?.moves?.join(', ') || 'N/A'}`);
                // ▲▲▲ FIN LOG ▲▲▲
                gameState.gameState.turn = data.turnData;
                if (data.turnData.possibleMoves && data.turnData.possibleMoves.length > 0) {
                    updateClickablePieces();
                }
            }
            updateTurnUI();
        }, MIN_ANIMATION_TIME);
    });
    // ▲▲▲ FIN DEL LISTENER ▲▲▲
    
    document.getElementById('chat-send-btn').addEventListener('click', () => {
        sendChatMessage();
    });
    
    document.getElementById('chat-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendChatMessage();
        }
    });

    // ▼▼▼ AÑADE ESTE BLOQUE DE LISTENERS ▼▼▼

    // --- 1. Botón "Volver al Lobby" ---
    const btnBackToLobby = document.getElementById('btn-back-to-lobby-ingame');
    const confirmLeaveModal = document.getElementById('confirm-leave-modal');
    const btnConfirmLeaveYes = document.getElementById('btn-confirm-leave-yes');
    const btnConfirmLeaveNo = document.getElementById('btn-confirm-leave-no');

    if (btnBackToLobby && confirmLeaveModal && btnConfirmLeaveYes && btnConfirmLeaveNo) {
        // Abrir modal de confirmación
        btnBackToLobby.addEventListener('click', () => {
            confirmLeaveModal.style.display = 'flex';
        });

        // Botón "No" (cerrar modal)
        btnConfirmLeaveNo.addEventListener('click', () => {
            confirmLeaveModal.style.display = 'none';
        });

        // Botón "Sí" (volver al lobby)
        btnConfirmLeaveYes.addEventListener('click', () => {
            // (Opcional: podrías emitir un socket.emit('leaveRoom', { roomId }); aquí)
            window.location.href = '/'; // Redirige a la raíz (lobby)
        });
    }

    // --- 2. Botón "Reglas Ludo" ---
    const btnGameRules = document.getElementById('game-rules-btn');
    const rulesModal = document.getElementById('rules-modal');
    const btnCloseRules = document.getElementById('btn-close-rules-modal');

    if (btnGameRules && rulesModal && btnCloseRules) {
        // Abrir modal de reglas
        btnGameRules.addEventListener('click', () => {
            rulesModal.style.display = 'flex';
        });

        // Cerrar modal de reglas
        btnCloseRules.addEventListener('click', () => {
            rulesModal.style.display = 'none';
        });
        
        // (Opcional) Cerrar si se hace clic fuera del contenido (en el overlay)
        rulesModal.addEventListener('click', (e) => {
            if (e.target === rulesModal) {
                rulesModal.style.display = 'none';
            }
        });
    }

    // --- 3. Botón "Chat" ---
    const chatToggleButton = document.getElementById('chat-toggle-btn');
    const chatWindow = document.getElementById('chat-window');
    const chatNotificationBadge = document.getElementById('chat-notification-badge');

    if (chatToggleButton && chatWindow) {
        chatToggleButton.addEventListener('click', () => {
            // Alterna la clase .visible que controla la animación CSS
            chatWindow.classList.toggle('visible');

            // Si la placa de notificación existe, la oculta al abrir el chat
            if (chatNotificationBadge && chatWindow.classList.contains('visible')) {
                chatNotificationBadge.style.display = 'none';
            }
        });
    }
    // ▲▲▲ FIN DE LOS LISTENERS AÑADIDOS ▲▲▲

    // 5. Funciones de Chat (sin cambios)
    function sendChatMessage() {
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        
        if (text) {
            // Encontrar nuestro nombre en el estado del juego
            const mySeat = gameState?.seats.find(s => s && s.playerId === myPlayerId);
            const senderName = mySeat ? mySeat.playerName : 'Jugador';
            
            socket.emit('sendLudoGameChat', {
                roomId: roomId,
                text: text,
                sender: senderName
            });
            input.value = '';
        }
    }
    
    function addChatMessage(sender, text) {
        const chatMessagesInner = document.getElementById('chat-messages-inner');
        const li = document.createElement('li');
        
        const senderSpan = document.createElement('span');
        senderSpan.className = 'sender';
        senderSpan.textContent = `${sender}:`;
        
        const textNode = document.createTextNode(` ${text}`);
        
        li.appendChild(senderSpan);
        li.appendChild(textNode);
        
        chatMessagesInner.appendChild(li); // Añade al final
        
        // Auto-scroll
        const chatMessages = document.getElementById('chat-messages');
        chatMessages.scrollTop = 0; // Mover al fondo (ya que está en flex-direction: column-reverse)
    }
    
    // Inicialización
    console.log('Cliente de Ludo iniciado. Sala:', roomId);
    
});