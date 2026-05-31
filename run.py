"""
Точка входа в приложение.
Запуск: python run.py
"""
from backend.app_factory import create_app

app = create_app()

if __name__ == '__main__':
    print('=' * 50)
    print('  Система заметок запущена!')
    print('=' * 50)
    app.run(host='0.0.0.0', port=5000, debug=True)