
document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api';

    let token = localStorage.getItem('survey_token');
    let currentSurveyId = null;
    let currentPublicSurveyId = null;
    let currentPublicQuestions = [];

    // ==========================================
    // ЭЛЕМЕНТЫ HTML
    // ==========================================

    // Авторизация
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    const loginMessage = document.getElementById('login-message');
    const registerMessage = document.getElementById('register-message');

    // Панель управления
    const surveyForm = document.getElementById('survey-form');
    const questionForm = document.getElementById('question-form');

    const surveyMessage = document.getElementById('survey-message');
    const questionMessage = document.getElementById('question-message');

    const authStatus = document.getElementById('auth-status');
    const dashboard = document.getElementById('survey-dashboard');
    const surveyList = document.getElementById('survey-list');
    const surveyDetails = document.getElementById('survey-details');
    const questionsList = document.getElementById('questions-list');

    const questionType = document.getElementById('question-type');
    const optionsContainer = document.getElementById('options-container');
    const questionOptions = document.getElementById('question-options');

    // Элементы статистики
    const statSurveys = document.getElementById('stat-surveys');
    const statQuestions = document.getElementById('stat-questions');
    const statAnswers = document.getElementById('stat-answers');
    const statPublic = document.getElementById('stat-public');

    // Публичный каталог
    const publicSurveyList =
        document.getElementById('public-surveys-list');

    const publicSurveyPlayer =
        document.getElementById('public-survey-player');

    const publicSurveyForm =
        document.getElementById('public-survey-form');

    const publicSurveyQuestions =
        document.getElementById('public-questions-list');

    const publicSurveyMessage =
        document.getElementById('public-survey-message');

    // ==========================================
    // ЗАПРОСЫ К СЕРВЕРУ
    // ==========================================

    async function apiRequest(url, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        let response;

        try {
            response = await fetch(API_URL + url, {
                ...options,
                headers
            });
        } catch (error) {
            throw new Error(
                'Не удалось связаться с сервером. Проверьте подключение.'
            );
        }

        let data;

        try {
            data = await response.json();
        } catch (error) {
            throw new Error('Сервер вернул некорректный ответ.');
        }

        if (!response.ok) {
            if (response.status === 401 && token) {
                token = null;
                localStorage.removeItem('survey_token');
                showAuthForms();
            }

            throw new Error(
                data.message || `Ошибка сервера: ${response.status}`
            );
        }

        return data;
    }

    // ==========================================
    // СТАТИСТИКА
    // ==========================================

    async function loadStatistics() {
        if (!token) {
            return;
        }

        try {
            const data = await apiRequest('/statistics');
            const stats = data.statistics;

            if (!stats) {
                return;
            }

            if (statSurveys) {
                statSurveys.textContent = stats.surveys;
            }

            if (statQuestions) {
                statQuestions.textContent = stats.questions;
            }

            if (statAnswers) {
                statAnswers.textContent = stats.answers;
            }

            if (statPublic) {
                statPublic.textContent = stats.publicSurveys;
            }

        } catch (error) {
            console.error(
                'Не удалось загрузить статистику:',
                error
            );
        }
    }

    // ==========================================
    // АВТОРИЗАЦИЯ И ПРОФИЛЬ
    // ==========================================

    function showDashboard(username = '') {
        authStatus.textContent = username
            ? `Вы вошли в систему: ${username}`
            : 'Вы авторизованы.';

        dashboard.hidden = false;
        loginForm.hidden = true;
        registerForm.hidden = true;
    }

    function showAuthForms() {
        dashboard.hidden = true;
        loginForm.hidden = false;
        registerForm.hidden = false;
        surveyDetails.hidden = true;

        authStatus.textContent =
            'Войдите в аккаунт, чтобы управлять опросами.';
    }

    async function loadProfile() {
        const data = await apiRequest('/profile');

        showDashboard(data.user.username);

        await loadStatistics();
        await loadSurveys();
    }

    // Регистрация
    registerForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        registerMessage.textContent = 'Выполняется регистрация...';

        try {
            const data = await apiRequest('/auth/register', {
                method: 'POST',
                body: JSON.stringify({
                    username: document.getElementById(
                        'register-username'
                    ).value,
                    email: document.getElementById(
                        'register-email'
                    ).value,
                    password: document.getElementById(
                        'register-password'
                    ).value
                })
            });

            registerMessage.textContent =
                data.message || 'Регистрация успешна. Теперь войдите.';

            registerForm.reset();
        } catch (error) {
            registerMessage.textContent = error.message;
        }
    });

    // Вход
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        loginMessage.textContent = 'Выполняется вход...';

        try {
            const data = await apiRequest('/auth/login', {
                method: 'POST',
                body: JSON.stringify({
                    email: document.getElementById('login-email').value,
                    password: document.getElementById('login-password').value
                })
            });

            token = data.token;
            localStorage.setItem('survey_token', token);

            loginForm.reset();

            await loadProfile();

            loginMessage.textContent = 'Вход выполнен успешно.';
        } catch (error) {
            loginMessage.textContent = error.message;
        }
    });

    // ==========================================
    // СОБСТВЕННЫЕ ОПРОСЫ
    // ==========================================

    async function loadSurveys() {
        surveyList.textContent = 'Загрузка опросов...';

        try {
            const data = await apiRequest('/surveys');

            surveyList.innerHTML = '';

            if (!data.surveys || data.surveys.length === 0) {
                surveyList.textContent = 'У вас пока нет опросов.';
                return;
            }

            data.surveys.forEach(survey => {
                const card = document.createElement('article');
                card.className = 'survey-card';

                const title = document.createElement('h3');
                title.textContent = survey.title;

                const description = document.createElement('p');
                description.textContent =
                    survey.description || 'Описание отсутствует';

                const viewButton = document.createElement('button');
                viewButton.type = 'button';
                viewButton.className = 'button';
                viewButton.textContent = 'Открыть';

                viewButton.addEventListener('click', () => {
                    openSurvey(survey.id);
                });

                const editButton = document.createElement('button');
                editButton.type = 'button';
                editButton.className = 'button button-secondary';
                editButton.textContent = 'Изменить';

                editButton.addEventListener('click', () => {
                    editSurvey(survey);
                });

                const deleteButton = document.createElement('button');
                deleteButton.type = 'button';
                deleteButton.className = 'button button-secondary';
                deleteButton.textContent = 'Удалить';

                deleteButton.addEventListener('click', () => {
                    deleteSurvey(survey.id);
                });

                card.append(
                    title,
                    description,
                    viewButton,
                    editButton,
                    deleteButton
                );

                surveyList.appendChild(card);
            });
        } catch (error) {
            surveyList.textContent =
                `Не удалось загрузить опросы: ${error.message}`;
        }
    }

    // Создание опроса
    surveyForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        surveyMessage.textContent = 'Создание опроса...';

        try {
            await apiRequest('/surveys', {
                method: 'POST',
                body: JSON.stringify({
                    title: document.getElementById('survey-title').value,
                    description: document.getElementById(
                        'survey-description'
                    ).value
                })
            });

            surveyForm.reset();
            surveyMessage.textContent = 'Опрос успешно создан!';

            await loadSurveys();
            await loadPublicSurveys();
            await loadStatistics();

        } catch (error) {
            surveyMessage.textContent = error.message;
        }
    });

    // Редактирование опроса
    async function editSurvey(survey) {
        const title = prompt('Новое название опроса:', survey.title);

        if (title === null || !title.trim()) {
            return;
        }

        const description = prompt(
            'Новое описание:',
            survey.description || ''
        );

        if (description === null) {
            return;
        }

        try {
            await apiRequest(`/surveys/${survey.id}`, {
                method: 'PUT',
                body: JSON.stringify({
                    title: title.trim(),
                    description
                })
            });

            await loadSurveys();
            await loadPublicSurveys();
            await loadStatistics();

        } catch (error) {
            alert(error.message);
        }
    }

    // Удаление опроса
    async function deleteSurvey(id) {
        if (!confirm('Вы действительно хотите удалить опрос?')) {
            return;
        }

        try {
            await apiRequest(`/surveys/${id}`, {
                method: 'DELETE'
            });

            if (currentSurveyId === id) {
                surveyDetails.hidden = true;
                currentSurveyId = null;
            }

            await loadSurveys();
            await loadPublicSurveys();
            await loadStatistics();

        } catch (error) {
            alert(error.message);
        }
    }

    // Открытие собственного опроса
    async function openSurvey(id) {
        currentSurveyId = id;
        surveyDetails.hidden = false;
        questionsList.textContent = 'Загрузка вопросов...';

        try {
            const data = await apiRequest(`/surveys/${id}`);

            document.getElementById('details-title').textContent =
                data.survey.title;

            document.getElementById('details-description').textContent =
                data.survey.description || 'Описание отсутствует';

            await loadQuestions();

            surveyDetails.scrollIntoView({
                behavior: 'smooth'
            });
        } catch (error) {
            questionsList.textContent =
                `Не удалось открыть опрос: ${error.message}`;
        }
    }

    // ==========================================
    // ВОПРОСЫ СОБСТВЕННЫХ ОПРОСОВ
    // ==========================================

    questionType.addEventListener('change', () => {
        const isText = questionType.value === 'text';

        optionsContainer.hidden = isText;
        questionOptions.required = !isText;
    });

    async function loadQuestions() {
        if (!currentSurveyId) {
            return;
        }

        questionsList.textContent = 'Загрузка вопросов...';

        try {
            const data = await apiRequest(
                `/questions/survey/${currentSurveyId}`
            );

            questionsList.innerHTML = '';

            if (!data.questions || data.questions.length === 0) {
                questionsList.textContent = 'Вопросов пока нет.';
                return;
            }

            const typeNames = {
                single: 'Один вариант ответа',
                multiple: 'Несколько вариантов ответа',
                text: 'Текстовый ответ'
            };

            data.questions.forEach((question, index) => {
                const card = document.createElement('article');
                card.className = 'question-card';

                const title = document.createElement('h4');
                title.textContent =
                    `${index + 1}. ${question.question_text}`;

                const type = document.createElement('p');
                type.textContent =
                    `Тип: ${typeNames[question.question_type] || question.question_type}`;

                card.append(title, type);

                if (question.options && question.options.length > 0) {
                    const list = document.createElement('ul');

                    question.options.forEach(option => {
                        const item = document.createElement('li');
                        item.textContent = option.option_text;
                        list.appendChild(item);
                    });

                    card.appendChild(list);
                }

                const deleteButton = document.createElement('button');
                deleteButton.type = 'button';
                deleteButton.className = 'button button-secondary';
                deleteButton.textContent = 'Удалить вопрос';

                deleteButton.addEventListener('click', () => {
                    deleteQuestion(question.id);
                });

                card.appendChild(deleteButton);
                questionsList.appendChild(card);
            });
        } catch (error) {
            questionsList.textContent =
                `Не удалось загрузить вопросы: ${error.message}`;
        }
    }

    // Создание вопроса
    questionForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!currentSurveyId) {
            return;
        }

        questionMessage.textContent = 'Добавление вопроса...';

        const text = document.getElementById('question-text').value.trim();
        const type = questionType.value;

        const options = type === 'text'
            ? []
            : questionOptions.value
                .split('\n')
                .map(option => option.trim())
                .filter(Boolean);

        if (!text) {
            questionMessage.textContent = 'Введите текст вопроса.';
            return;
        }

        if (type !== 'text' && options.length < 2) {
            questionMessage.textContent =
                'Добавьте минимум два варианта ответа.';
            return;
        }

        try {
            await apiRequest(`/questions/survey/${currentSurveyId}`, {
                method: 'POST',
                body: JSON.stringify({
                    question_text: text,
                    question_type: type,
                    options
                })
            });

            questionForm.reset();
            questionType.dispatchEvent(new Event('change'));

            questionMessage.textContent = 'Вопрос успешно добавлен!';

            await loadQuestions();
            await loadPublicSurveys();
            await loadStatistics();

        } catch (error) {
            questionMessage.textContent = error.message;
        }
    });

    // Удаление вопроса
    async function deleteQuestion(id) {
        if (!confirm('Удалить этот вопрос?')) {
            return;
        }

        try {
            await apiRequest(`/questions/${id}`, {
                method: 'DELETE'
            });

            await loadQuestions();
            await loadPublicSurveys();
            await loadStatistics();

        } catch (error) {
            alert(error.message);
        }
    }

    // ==========================================
    // ПУБЛИЧНЫЙ КАТАЛОГ
    // ==========================================

    async function loadPublicSurveys() {
        publicSurveyList.textContent = 'Загрузка публичных опросов...';

        try {
            const data = await apiRequest('/public/surveys');

            publicSurveyList.innerHTML = '';

            if (!data.surveys || data.surveys.length === 0) {
                publicSurveyList.textContent =
                    'Пока нет доступных опросов.';
                return;
            }

            data.surveys.forEach(survey => {
                const card = document.createElement('article');
                card.className = 'survey-card';

                const title = document.createElement('h3');
                title.textContent = survey.title;

                const description = document.createElement('p');
                description.textContent =
                    survey.description || 'Описание отсутствует';

                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'button';
                button.textContent = 'Пройти опрос';

                button.addEventListener('click', () => {
                    openPublicSurvey(survey.id);
                });

                card.append(title, description, button);
                publicSurveyList.appendChild(card);
            });
        } catch (error) {
            publicSurveyList.textContent =
                `Не удалось загрузить каталог: ${error.message}`;
        }
    }

    // ==========================================
    // ПРОХОЖДЕНИЕ ПУБЛИЧНЫХ ОПРОСОВ
    // ==========================================

    async function openPublicSurvey(id) {
        currentPublicSurveyId = id;
        currentPublicQuestions = [];

        publicSurveyPlayer.hidden = false;
        publicSurveyQuestions.textContent = 'Загрузка вопросов...';
        publicSurveyMessage.textContent = '';

        publicSurveyPlayer.scrollIntoView({
            behavior: 'smooth'
        });

        try {
            const data = await apiRequest(`/public/surveys/${id}`);

            currentPublicQuestions = data.questions || [];

            document.getElementById('public-survey-title').textContent =
                data.survey.title;

            document.getElementById('public-survey-description').textContent =
                data.survey.description || 'Описание отсутствует';

            publicSurveyQuestions.innerHTML = '';

            if (currentPublicQuestions.length === 0) {
                publicSurveyQuestions.textContent =
                    'В этом опросе пока нет вопросов.';
                return;
            }

            currentPublicQuestions.forEach((question, index) => {
                const card = document.createElement('article');
                card.className = 'question-card public-question-card';

                const heading = document.createElement('h4');
                heading.textContent =
                    `${index + 1}. ${question.question_text}`;

                card.appendChild(heading);

                if (question.question_type === 'text') {
                    const label = document.createElement('label');
                    const textarea = document.createElement('textarea');

                    textarea.id = `public-answer-${question.id}`;
                    textarea.rows = 3;
                    textarea.required = true;

                    label.htmlFor = textarea.id;
                    label.textContent = 'Ваш ответ';

                    card.append(label, textarea);
                } else {
                    const inputType =
                        question.question_type === 'single'
                            ? 'radio'
                            : 'checkbox';

                    (question.options || []).forEach(option => {
                        const label = document.createElement('label');
                        label.className = 'answer-option';

                        const input = document.createElement('input');
                        input.type = inputType;
                        input.name = `question-${question.id}`;
                        input.value = option.id;

                        if (inputType === 'radio') {
                            input.required = true;
                        }

                        const text = document.createElement('span');
                        text.textContent = option.option_text;

                        label.append(input, text);
                        card.appendChild(label);
                    });
                }

                publicSurveyQuestions.appendChild(card);
            });
        } catch (error) {
            publicSurveyQuestions.textContent =
                `Не удалось открыть опрос: ${error.message}`;
        }
    }

    // Отправка ответов
    publicSurveyForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!currentPublicSurveyId) {
            return;
        }

        if (currentPublicQuestions.length === 0) {
            publicSurveyMessage.textContent =
                'В этом опросе нет вопросов для ответа.';
            return;
        }

        const answers = [];

        for (const question of currentPublicQuestions) {
            const answer = {
                question_id: question.id
            };

            if (question.question_type === 'text') {
                const textarea = document.getElementById(
                    `public-answer-${question.id}`
                );

                const textAnswer = textarea.value.trim();

                if (!textAnswer) {
                    publicSurveyMessage.textContent =
                        'Ответьте на все вопросы.';

                    textarea.focus();
                    return;
                }

                answer.text_answer = textAnswer;
            } else {
                const selected =
                    publicSurveyQuestions.querySelectorAll(
                        `input[name="question-${question.id}"]:checked`
                    );

                const optionIds = Array.from(selected).map(input =>
                    Number(input.value)
                );

                if (optionIds.length === 0) {
                    publicSurveyMessage.textContent =
                        'Ответьте на все вопросы.';

                    return;
                }

                if (
                    question.question_type === 'single' &&
                    optionIds.length !== 1
                ) {
                    publicSurveyMessage.textContent =
                        'Выберите только один вариант ответа.';

                    return;
                }

                answer.option_ids = optionIds;
            }

            answers.push(answer);
        }

        const submitButton = publicSurveyForm.querySelector(
            'button[type="submit"]'
        );

        submitButton.disabled = true;
        publicSurveyMessage.textContent = 'Отправка ответов...';

        try {
            const data = await apiRequest(
                `/public/surveys/${currentPublicSurveyId}/submissions`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        answers
                    })
                }
            );

            publicSurveyMessage.textContent =
                `${data.message || 'Ответы успешно сохранены!'} ` +
                `Номер отправки: ${data.submission_id}`;

            publicSurveyForm.reset();

            // Обновляем статистику после отправки ответов
            await loadStatistics();

        } catch (error) {
            publicSurveyMessage.textContent = error.message;
        } finally {
            submitButton.disabled = false;
        }
    });

    // ==========================================
    // ДОПОЛНИТЕЛЬНЫЕ КНОПКИ
    // ==========================================

    // Обновление каталога
    const refreshPublicSurveysButton =
        document.getElementById('refresh-public-surveys');

    if (refreshPublicSurveysButton) {
        refreshPublicSurveysButton.addEventListener(
            'click',
            loadPublicSurveys
        );
    }

    // Закрытие публичного опроса
    const closePublicSurveyButton =
        document.getElementById('close-public-survey');

    if (closePublicSurveyButton) {
        closePublicSurveyButton.addEventListener('click', () => {
            publicSurveyPlayer.hidden = true;
            currentPublicSurveyId = null;
            currentPublicQuestions = [];

            publicSurveyForm.reset();
            publicSurveyMessage.textContent = '';

            document.getElementById('public-surveys')
                .scrollIntoView({
                    behavior: 'smooth'
                });
        });
    }

    // ==========================================
    // ВЫХОД И ВОССТАНОВЛЕНИЕ СЕССИИ
    // ==========================================

    // Выход из аккаунта
    document.getElementById('logout-button')
        .addEventListener('click', () => {
            token = null;
            currentSurveyId = null;

            localStorage.removeItem('survey_token');

            showAuthForms();
        });

    // Закрытие деталей собственного опроса
    document.getElementById('close-details')
        .addEventListener('click', () => {
            surveyDetails.hidden = true;
            currentSurveyId = null;
        });

    // ==========================================
    // ПЕРВОНАЧАЛЬНЫЙ ЗАПУСК
    // ==========================================

    // Загружаем публичные опросы независимо от авторизации
    loadPublicSurveys();

    // Восстанавливаем пользовательскую сессию
    if (token) {
        loadProfile().catch(() => {
            token = null;
            localStorage.removeItem('survey_token');
            showAuthForms();
        });
    } else {
        showAuthForms();
    }
});
