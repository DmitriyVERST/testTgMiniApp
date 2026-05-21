

var currentStep = 1;
var canSwitchBlock = true;
var selectedColorName = '';

// Telegram 
var tg = null;
if (window.Telegram && window.Telegram.WebApp) {
    tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();
}

// Элементы на странице
var progressBar = document.getElementById('progressBar');
var colorPalette = document.getElementById('colorPalette');
var colorResult = document.getElementById('colorResult');
var colorResultName = document.getElementById('colorResultName');
var btnColorNext = document.getElementById('btnColorNext');
var guestbookForm = document.getElementById('guestbookForm');
var guestbookList = document.getElementById('guestbookList');
var guestbookEmpty = document.getElementById('guestbookEmpty');
var btnRestart = document.getElementById('btnRestart');
var btnClose = document.getElementById('btnClose');

var toastTimer = null;


// --- Переход между блоками ---

function getBlock(stepNumber) {
    return document.getElementById('block-' + stepNumber);
}

function setProgress(stepNumber) {
    var percent = (stepNumber / TOTAL_STEPS) * 100;
    progressBar.style.width = percent + '%';
}

function showBlock(stepNumber) {
    var i;
    var block;
    var allBlocks = document.querySelectorAll('.block');

    for (i = 0; i < allBlocks.length; i++) {
        block = allBlocks[i];
        block.classList.remove('block--active', 'block--leaving');
        block.style.display = 'none';
    }

    block = getBlock(stepNumber);
    block.style.display = 'flex';
    block.classList.add('block--active');

    currentStep = stepNumber;
    setProgress(stepNumber);
    window.scrollTo(0, 0);
}

function goToNextBlock(nextStep) {
    var oldBlock;

    if (!canSwitchBlock) {
        return;
    }
    if (nextStep < 1 || nextStep > TOTAL_STEPS) {
        return;
    }

    oldBlock = getBlock(currentStep);

    canSwitchBlock = false;
    oldBlock.classList.remove('block--active');
    oldBlock.classList.add('block--leaving');

    setTimeout(function () {
        showBlock(nextStep);
        canSwitchBlock = true;
    }, 350);
}


// --- Гостевая книга на экране ---

function formatDate(dateString) {
    var date = new Date(dateString);
    if (isNaN(date.getTime())) {
        return dateString;
    }
    return date.toLocaleString('ru-RU');
}

function showMessages(list) {
    var i;
    var item;
    var html = '';

    guestbookList.innerHTML = '';

    if (!list || list.length === 0) {
        guestbookEmpty.hidden = false;
        guestbookList.hidden = true;
        return;
    }

    guestbookEmpty.hidden = true;
    guestbookList.hidden = false;

    for (i = 0; i < list.length; i++) {
        item = list[i];
        html += '<li class="guestbook-list__item">';
        html += '<div class="guestbook-list__name">' + item.name + '</div>';
        html += '<div class="guestbook-list__text">' + item.message + '</div>';
        html += '<div class="guestbook-list__time">' + formatDate(item.created_at) + '</div>';
        html += '</li>';
    }

    guestbookList.innerHTML = html;
}

function reloadMessages(showErrorToast) {
    loadMessagesFromServer()
        .then(function (list) {
            if (list && list.status === 'error') {
                throw new Error(list.message);
            }
            if (!Array.isArray(list)) {
                throw new Error('Неверный ответ сервера');
            }
            showMessages(list);
        })
        .catch(function (error) {
            console.warn('Загрузка сообщений:', error.message);
            if (showErrorToast) {
                showToast('Не удалось загрузить: ' + error.message);
            }
        });
}


// --- Всплывающее уведомление ---

function showToast(text) {
    var toast = document.querySelector('.toast');

    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast';
        document.body.appendChild(toast);
    }

    toast.textContent = text;
    toast.classList.add('toast--visible');

    if (toastTimer) {
        clearTimeout(toastTimer);
    }

    toastTimer = setTimeout(function () {
        toast.classList.remove('toast--visible');
    }, 2500);
}


// --- Сброс викторины ---

function restartQuiz() {
    var i;
    var blocks = document.querySelectorAll('.block');
    var colorButtons = colorPalette.querySelectorAll('.palette__item');

    currentStep = 1;
    canSwitchBlock = true;
    selectedColorName = '';

    for (i = 0; i < blocks.length; i++) {
        blocks[i].classList.remove('block--active', 'block--leaving');
        if (i === 0) {
            blocks[i].style.display = 'flex';
            blocks[i].classList.add('block--active');
        } else {
            blocks[i].style.display = 'none';
        }
    }

    colorResult.hidden = true;
    btnColorNext.disabled = true;

    for (i = 0; i < colorButtons.length; i++) {
        colorButtons[i].classList.remove('palette__item--selected');
    }

    document.getElementById('wishName').value = '';
    document.getElementById('wishMessage').value = '';
    guestbookForm.reset();

    setProgress(1);
    window.scrollTo(0, 0);
    reloadMessages(true);
}


// --- Обработчики кнопок ---

var nextButtons = document.querySelectorAll('.btn--next, .btn--finish');
var j;

for (j = 0; j < nextButtons.length; j++) {
    nextButtons[j].addEventListener('click', function () {
        var nextStep = Number(this.getAttribute('data-next'));
        var button = this;

        if (currentStep === 2) {
            saveColorToServer()
                .catch(function (error) {
                    console.error(error);
                    showToast(error.message || 'Цвет не сохранился в БД');
                })
                .finally(function () {
                    goToNextBlock(nextStep);
                });
            return;
        }

        if (currentStep === 4) {
            saveWishToServer()
                .catch(function (error) {
                    console.error(error);
                    showToast('Пожелание не сохранилось в БД');
                })
                .finally(function () {
                    goToNextBlock(nextStep);
                });
            return;
        }

        goToNextBlock(nextStep);
    });
}

colorPalette.addEventListener('click', function (event) {
    var button = event.target;
    var colorName;
    var buttons = colorPalette.querySelectorAll('.palette__item');
    var k;

    if (!button.classList.contains('palette__item')) {
        return;
    }

    for (k = 0; k < buttons.length; k++) {
        buttons[k].classList.remove('palette__item--selected');
    }

    button.classList.add('palette__item--selected');

    colorName = button.getAttribute('data-color');
    selectedColorName = colorName;
    colorResultName.textContent = colorName;
    colorResult.hidden = false;
    btnColorNext.disabled = false;

    if (tg && tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('light');
    }
});

guestbookForm.addEventListener('submit', function (event) {
    var name;
    var message;

    event.preventDefault();

    name = document.getElementById('guestName').value.trim();
    message = document.getElementById('guestMessage').value.trim();

    if (name === '' || message === '') {
        showToast('Заполните имя и поздравление');
        return;
    }

    saveMessageToServer(name, message)
        .then(function (result) {
            if (result.status !== 'success') {
                throw new Error(result.message || 'Ошибка сохранения');
            }
            guestbookForm.reset();
            showToast('Спасибо! Сохранено в базе данных');
            reloadMessages(true);

            if (tg && tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('success');
            }
        })
        .catch(function (error) {
            console.error(error);
            showToast('Ошибка: ' + error.message);
        });
});

btnRestart.addEventListener('click', function () {
    restartQuiz();

    if (tg && tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('medium');
    }
});

btnClose.addEventListener('click', function () {
    if (tg) {
        tg.close();
    } else {
        showToast('Спасибо за участие!');
    }
});


// --- Старт при загрузке страницы ---

var blocksOnStart = document.querySelectorAll('.block');
var n;

for (n = 1; n < blocksOnStart.length; n++) {
    blocksOnStart[n].style.display = 'none';
}

setProgress(1);
reloadMessages(false);
