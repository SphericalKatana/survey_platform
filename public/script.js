
document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api';
    let token = localStorage.getItem('survey_token');
    let currentSurveyId = null;

    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const surveyForm = document.getElementById('survey-form');
    const questionForm = document.getElementById('question-form');

    const loginMessage = document.getElementById('login-message');
    const registerMessage = document.getElementById('register-message');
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

    // Универсальный запрос к серверу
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
            if (response.status === 401) {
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

    // Отображение панели управления
    function showDashboard(username = '') {
        authStatus.textContent = username
            ? `Вы вошли в систему: ${username}`
            : 'Вы авторизованы.';

        dashboard.hidden = false;
        loginForm.hidden = true;
        registerForm.hidden = true;
    }

    // Отображение форм авторизации
    function showAuthForms() {
        dashboard.hidden = true;
        loginForm.hidden = false;
        registerForm.hidden = false;
        surveyDetails.hidden = true;

        authStatus.textContent =
            'Войдите в аккаунт, чтобы управлять опросами.';
    }

    // Получение профиля
    async function loadProfile() {
        const data = await apiRequest('/profile');
        showDashboard(data.user.username);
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
                    username: document.getElementById('register-username').value,
                    email: document.getElementById('register-email').value,
                    password: document.getElementById('register-password').value
                })
            });

            registerMessage.textContent =
                data.message || 'Регистрация успешна. Теперь войдите.';

            registerForm.reset();
        } catch (error) {
            registerMessage.textContent = error.message;
        }
    });

    // Авторизация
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

    // Загрузка списка опросов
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
                viewButton.className = 'button';
                viewButton.textContent = 'Открыть';

                viewButton.addEventListener('click', () => {
                    openSurvey(survey.id);
                });

                const editButton = document.createElement('button');
                editButton.className = 'button button-secondary';
                editButton.textContent = 'Изменить';

                editButton.addEventListener('click', () => {
                    editSurvey(survey);
                });

                const deleteButton = document.createElement('button');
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
                    description:
                        document.getElementById('survey-description').value
                })
            });

            surveyForm.reset();
            surveyMessage.textContent = 'Опрос успешно создан!';

            await loadSurveys();
        } catch (error) {
            surveyMessage.textContent = error.message;
        }
    });

    // Редактирование опроса
    async function editSurvey(survey) {
        const title = prompt('Новое название опроса:', survey.title);

        if (title === null || !title.trim()) return;

        const description = prompt(
            'Новое описание:',
            survey.description || ''
        );

        if (description === null) return;

        try {
            await apiRequest(`/surveys/${survey.id}`, {
                method: 'PUT',
                body: JSON.stringify({
                    title: title.trim(),
                    description
                })
            });

            await loadSurveys();
        } catch (error) {
            alert(error.message);
        }
    }

    // Удаление опроса
    async function deleteSurvey(id) {
        if (!confirm('Вы действительно хотите удалить опрос?')) return;

        try {
            await apiRequest(`/surveys/${id}`, {
                method: 'DELETE'
            });

            if (currentSurveyId === id) {
                surveyDetails.hidden = true;
                currentSurveyId = null;
            }

            await loadSurveys();
        } catch (error) {
            alert(error.message);
        }
    }

    // Открытие опроса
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

    // Изменение типа вопроса
    questionType.addEventListener('change', () => {
        const isText = questionType.value === 'text';

        optionsContainer.hidden = isText;
        questionOptions.required = !isText;
    });

    // Загрузка вопросов
    async function loadQuestions() {
        if (!currentSurveyId) return;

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
                    `Тип: ${typeNames[question.question_type]}`;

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

        if (!currentSurveyId) return;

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
        } catch (error) {
            questionMessage.textContent = error.message;
        }
    });

    // Удаление вопроса
    async function deleteQuestion(id) {
        if (!confirm('Удалить этот вопрос?')) return;

        try {
            await apiRequest(`/questions/${id}`, {
                method: 'DELETE'
            });

            await loadQuestions();
        } catch (error) {
            alert(error.message);
        }
    }

    // Выход из аккаунта
    document.getElementById('logout-button').addEventListener('click', () => {
        token = null;
        currentSurveyId = null;

        localStorage.removeItem('survey_token');

        showAuthForms();
    });

    // Закрытие деталей опроса
    document.getElementById('close-details').addEventListener('click', () => {
        surveyDetails.hidden = true;
        currentSurveyId = null;
    });

    // Восстановление сессии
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
