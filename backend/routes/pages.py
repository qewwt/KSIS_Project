"""
Маршруты для отдачи HTML-страниц (серверный рендеринг шаблонов).
"""
from flask import Blueprint, render_template

pages_bp = Blueprint('pages', __name__)


@pages_bp.route('/')
@pages_bp.route('/login')
@pages_bp.route('/register')
@pages_bp.route('/notes')
def index():
    """Все маршруты отдают один и тот же шаблон.
    Навигация между страницами реализована на клиенте (JS)."""
    return render_template('index.html')
