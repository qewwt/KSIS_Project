"""
Фабрика приложения Flask.
Создаёт и настраивает экземпляр приложения, регистрирует расширения
и маршруты.
"""
from flask import Flask, jsonify
from config import Config
from backend.extensions import db, login_manager


def create_app():
    """Создание и конфигурация Flask-приложения."""
    app = Flask(
        __name__,
        template_folder='../frontend/templates',
        static_folder='../frontend/static'
    )
    app.config.from_object(Config)

    # Инициализация расширений
    db.init_app(app)
    login_manager.init_app(app)

    # Настройка Flask-Login
    login_manager.login_view = None  # Отключаем редирект, используем JSON-ответы

    @login_manager.user_loader
    def load_user(user_id):
        from backend.models.user import User
        return User.query.get(int(user_id))

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({'error': 'Необходима авторизация'}), 401

    # Регистрация Blueprint-ов (маршрутов)
    from backend.routes.auth import auth_bp
    from backend.routes.notes import notes_bp
    from backend.routes.categories import categories_bp
    from backend.routes.pages import pages_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(categories_bp)
    app.register_blueprint(pages_bp)

    # Создание таблиц в БД при первом запуске
    with app.app_context():
        from backend.models.user import User       # noqa: F811
        from backend.models.note import Note        # noqa: F401
        from backend.models.category import Category  # noqa: F401
        db.create_all()

    return app
