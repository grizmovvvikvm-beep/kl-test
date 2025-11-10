// js/core.js - Общие утилиты и управление приложением

// Селекторы
function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.from(document.querySelectorAll(sel)); }

// Escape HTML
function escapeHtml(s) { 
    if(!s) return ''; 
    return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]); 
}

// Capitalize
function capitalize(s) { 
    return String(s).charAt(0).toUpperCase() + String(s).slice(1); 
}

// Theme Management
const ThemeManager = {
    key: 'kurslight.theme',
    
    setTheme(t) {
        document.documentElement.setAttribute('data-theme', t);
        localStorage.setItem(this.key, t);
        const icon = $('#themeIcon');
        if(icon) icon.className = (t === 'dark') ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    },
    
    init() {
        const saved = localStorage.getItem(this.key) || 'dark';
        this.setTheme(saved);
        const sel = $('#appearance-theme-select');
        if(sel) sel.value = saved;
    },
    
    toggle() {
        const now = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        this.setTheme(now);
    }
};

// Navigation System
const Navigation = {
    currentSection: 'dashboard',
    
    setup() {
        this.setupMainNavigation();
        this.setupFirewallNavigation();
        this.setupModalHandlers();
    },
    
    setupMainNavigation() {
        // Обработка кликов по основным пунктам меню (первый уровень)
        $all('.nav > li > a').forEach(a => {
            a.addEventListener('click', e => {
                e.preventDefault();
                
                const parentLi = a.closest('li');
                const hasSub = parentLi.querySelector('.submenu');
                
                if (hasSub) {
                    // Для пунктов с подменю - только открываем/закрываем подменю
                    const siblings = Array.from(parentLi.parentNode.children);
                    siblings.forEach(sibling => {
                        if (sibling !== parentLi) {
                            sibling.classList.remove('open');
                        }
                    });
                    parentLi.classList.toggle('open');
                } else {
                    // Для пунктов без подменю - переходим к разделу
                    $all('.nav a').forEach(n => n.classList.remove('active'));
                    a.classList.add('active');
                    this.showSection(a.dataset.section);
                }
            });
        });

        // Обработка кликов по подменю (второй уровень)
        $all('.submenu:not(.inner) a').forEach(sa => {
            sa.addEventListener('click', e => {
                e.preventDefault();
                
                // Закрываем все другие открытые меню
                $all('.nav li').forEach(li => li.classList.remove('open'));
                
                // Находим и открываем родительское меню
                const mainNavItem = sa.closest('.nav > li');
                if (mainNavItem) {
                    mainNavItem.classList.add('open');
                    
                    // Активируем родительскую ссылку
                    const mainNavLink = mainNavItem.querySelector('a');
                    $all('.nav a').forEach(n => n.classList.remove('active'));
                    if (mainNavLink) mainNavLink.classList.add('active');
                }
                
                // Активируем текущую ссылку
                sa.classList.add('active');
                
                const sub = sa.dataset.subsection;
                this.handleSubsection(sub);
            });
        });

        // Обработка кликов по внутренним подменю (третий уровень)
        $all('.submenu.inner a').forEach(sa => {
            sa.addEventListener('click', e => {
                e.preventDefault();
                
                // Закрываем все другие открытые меню
                $all('.nav li').forEach(li => li.classList.remove('open'));
                
                // Находим все родительские меню и открываем их
                let current = sa;
                const parents = [];
                
                while (current && !current.classList.contains('nav')) {
                    if (current.classList.contains('submenu')) {
                        const parentLi = current.closest('li');
                        if (parentLi) {
                            parents.push(parentLi);
                        }
                    }
                    current = current.parentElement;
                }
                
                // Открываем все родительские меню снизу вверх
                parents.reverse().forEach(parentLi => {
                    parentLi.classList.add('open');
                });
                
                // Активируем все родительские ссылки
                $all('.nav a').forEach(n => n.classList.remove('active'));
                parents.forEach(parentLi => {
                    const parentLink = parentLi.querySelector('a');
                    if (parentLink) parentLink.classList.add('active');
                });
                
                // Активируем текущую ссылку
                sa.classList.add('active');
                
                const sub = sa.dataset.subsection;
                this.handleSubsection(sub);
            });
        });
    },
    
    setupFirewallNavigation() {
        $all('.firewall-nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const section = btn.dataset.section;
                this.showFirewallSection(section);
            });
        });
    },
    
    setupModalHandlers() {
        // Закрытие overlay при клике вне модального окна
        $all('.overlay').forEach(ov => {
            ov.addEventListener('click', e => { 
                if(e.target === ov) ov.style.display = 'none'; 
            });
        });
        
        // Theme toggle
        $('#themeToggle').addEventListener('click', () => ThemeManager.toggle());
        
        // Appearance modal
        $all('[data-subsection="appearance"]').forEach(a => {
            a.addEventListener('click', e => {
                e.preventDefault();
                $('#appearanceOverlay').style.display = 'flex';
            });
        });
        
        $('#appearance-cancel').addEventListener('click', () => $('#appearanceOverlay').style.display = 'none');
        $('#appearance-save').addEventListener('click', () => {
            const theme = $('#appearance-theme-select').value || 'dark';
            ThemeManager.setTheme(theme);
            $('#appearanceOverlay').style.display = 'none';
        });
    },
    
    showSection(section) {
        this.currentSection = section;
        document.getElementById('pageTitle').textContent = section ? 
            (section.charAt(0).toUpperCase() + section.slice(1)) : 'Dashboard';
        
        // Скрыть все секции
        $all('section[id^="view"]').forEach(s => s.style.display = 'none');
        
        // Показать выбранную секцию
        const targetSection = $(`#view${section.charAt(0).toUpperCase() + section.slice(1)}`);
        if (targetSection) {
            targetSection.style.display = 'block';
        } else {
            console.warn('Section not found:', section);
        }
        
        // Инициализация модуля
        this.initializeModule(section);
    },
    
    showFirewallSection(section) {
        $all('.firewall-section').forEach(s => s.classList.remove('active'));
        $all('.firewall-nav-btn').forEach(btn => btn.classList.remove('active'));
        
        $(`#firewall-${section}`).classList.add('active');
        $(`.firewall-nav-btn[data-section="${section}"]`).classList.add('active');
        
        if (typeof window.Firewall !== 'undefined') {
            window.Firewall.loadSection(section);
        }
    },
    
    handleSubsection(sub) {
        console.log('Handling subsection:', sub);
        
        if (sub && sub.startsWith('diag-')) { 
            if (typeof window.Diagnostics !== 'undefined') {
                window.Diagnostics.openTool(sub);
            }
            return; 
        }
        
        const subsectionMap = {
            'interfaces': 'interfaces',
            'radius': 'radius', 
            'aliases': 'firewall',
            'wan': 'firewall',
            'ovpn-global': 'firewall',
            'instances': 'openvpn',
            'users': 'users',
            'groups': 'groups',
            'certificates': 'certificates',
            'authorities': 'authorities',
            'diagnostics': 'diagnostics',
            'appearance': 'appearance'
        };
        
        const section = subsectionMap[sub];
        if (section) {
            this.showSection(section);
            
            if (section === 'firewall') {
                setTimeout(() => {
                    if (sub === 'aliases') this.showFirewallSection('aliases');
                    else if (sub === 'wan') this.showFirewallSection('wan-rules');
                    else if (sub === 'ovpn-global') this.showFirewallSection('ovpn-rules');
                }, 100);
            }
            
            // Особый случай для appearance - открываем модальное окно
            if (sub === 'appearance') {
                $('#appearanceOverlay').style.display = 'flex';
            }
        } else {
            console.warn('Unknown subsection:', sub);
        }
    },
    
    initializeModule(module) {
        console.log('Initializing module:', module);
        
        switch(module) {
            case 'dashboard':
                if (typeof window.Dashboard !== 'undefined') window.Dashboard.init();
                break;
            case 'firewall':
                if (typeof window.Firewall !== 'undefined') window.Firewall.init();
                break;
            case 'openvpn':
                if (typeof window.OpenVPN !== 'undefined') window.OpenVPN.init();
                break;
            case 'users':
                if (typeof window.System !== 'undefined') window.System.loadUsers();
                break;
            case 'groups':
                if (typeof window.System !== 'undefined') window.System.loadGroups();
                break;
            case 'certificates':
                if (typeof window.System !== 'undefined') window.System.loadCertificates();
                break;
            case 'authorities':
                if (typeof window.System !== 'undefined') window.System.loadAuthorities();
                break;
            case 'interfaces':
                if (typeof window.System !== 'undefined') window.System.loadInterfaces();
                break;
            case 'radius':
                if (typeof window.System !== 'undefined') window.System.loadRadius();
                break;
            case 'diagnostics':
                if (typeof window.Diagnostics !== 'undefined') window.Diagnostics.init();
                break;
        }
    }
};

// API Utilities
const API = {
    async get(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('API GET Error:', error);
            throw error;
        }
    },
    
    async post(url, data) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('API POST Error:', error);
            throw error;
        }
    },
    
    async put(url, data) {
        try {
            const response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('API PUT Error:', error);
            throw error;
        }
    },
    
    async delete(url) {
        try {
            const response = await fetch(url, { method: 'DELETE' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('API DELETE Error:', error);
            throw error;
        }
    }
};

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    ThemeManager.init();
    Navigation.setup();
    Navigation.showSection('dashboard');
});

// Export for other modules
window.Core = {
    $, $all, escapeHtml, capitalize,
    ThemeManager, Navigation, API
};