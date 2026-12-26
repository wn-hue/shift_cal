/* Use the shipped app's artwork without replacing its web controls or their text. */
(() => {
    'use strict';

    const appSprite = './assets/app-icons.svg?v=native-133';
    const routineSprite = './assets/routine-icons.svg?v=20261218';
    const namespace = 'http://www.w3.org/2000/svg';

    function icon(name, cssClass, sprite = appSprite) {
        const graphic = document.createElementNS(namespace, 'svg');
        graphic.setAttribute('viewBox', '0 0 24 24');
        graphic.setAttribute('aria-hidden', 'true');
        graphic.setAttribute('focusable', 'false');
        graphic.setAttribute('fill', 'currentColor');
        graphic.setAttribute('class', cssClass);
        graphic.append(use(name, sprite));
        return graphic;
    }

    function use(name, sprite = appSprite) {
        const symbol = document.createElementNS(namespace, 'use');
        symbol.setAttribute('href', sprite + '#' + name);
        return symbol;
    }

    const navigation = {
        'bnav-cal': 'NavigationCalendar',
        'bnav-pay': 'NavigationWallet',
        'bnav-menu': 'NavigationMeals',
        'account-menu-button': 'NavigationMore'
    };
    for (const [id, name] of Object.entries(navigation)) {
        const placeholder = document.querySelector('#' + id + ' .nav-visual > svg');
        if (!placeholder) continue;
        const graphic = icon(name, 'app-tab-icon');
        graphic.firstElementChild.setAttribute('class', 'nav-outline');
        const selected = use(name + 'Fill');
        selected.setAttribute('class', 'nav-filled');
        graphic.append(selected);
        placeholder.replaceWith(graphic);
    }

    const menuIcons = [
        ['#menu-group-open .group-summary-icon, #bnav-groups .menu-service-icon', 'MenuGroup', 'teal'],
        ['#commute-open .menu-service-icon', 'MenuBus', 'blue'],
        ['#lost-found-open .menu-service-icon', 'MenuLost'],
        ['#shift-life-guide-open .menu-service-icon', 'MenuGuide'],
        ['#meal-keywords-open .menu-service-icon', 'MenuMealKeywords', 'routine'],
        ['#local-food-open .menu-service-icon', 'MenuLocalFood'],
        ['#small-routines-open .menu-service-icon', 'Sprout', 'routine', routineSprite],
        ['#upcoming-agenda-menu .menu-service-icon', 'MenuAgenda', 'blue'],
        ['#menu-linked-calendar .menu-service-icon', 'MenuCalendar'],
        ['#native-alarm-open .menu-service-icon, #iphone-alarm-guide-link .menu-service-icon', 'MenuAlarm', 'gray'],
        ['#menu-calendar-export .menu-service-icon', 'MenuCalendar'],
        ['#yearly-work-recap-open .menu-service-icon', 'MenuRecap', 'indigo'],
        ['#onboarding-reopen .menu-service-icon', 'MenuRestart', 'teal'],
        ['#view-all .lab-entry .menu-service-icon', 'MenuLab']
    ];
    function applyMenuIcons() {
        for (const [selector, name, tone = 'art', sprite] of menuIcons) {
            for (const target of document.querySelectorAll(selector)) {
                if (target.dataset.appIcon === name) continue;
                target.dataset.appIcon = name;
                target.dataset.appIconTone = tone;
                target.replaceChildren(icon(name, 'app-service-icon', sprite));
            }
        }
    }

    const header = document.getElementById('header-calendar-actions');
    function applyHeaderIcons() {
        const controls = [
            [header?.querySelector('[onclick="openScheduleShare()"]'), 'CalendarShare'],
            [header?.querySelector('[onclick="openMonthStatsModal()"]'), 'CalendarStats'],
            [document.getElementById('calendar-settings'), 'MenuSettings']
        ];
        for (const [button, name] of controls) {
            if (!button || button.dataset.appIcon === name) continue;
            button.dataset.appIcon = name;
            button.replaceChildren(icon(name, 'app-calendar-icon'));
        }
    }

    if (header) {
        const toggle = document.createElement('button');
        toggle.id = 'calendar-groups-toggle';
        toggle.type = 'button';
        toggle.className = 'icon-button';
        toggle.setAttribute('aria-label', '조별 근무');
        toggle.setAttribute('aria-pressed', 'false');
        toggle.setAttribute('aria-controls', 'view-groups');
        const graphic = icon('CalendarGroups', 'app-calendar-icon');
        graphic.firstElementChild.setAttribute('class', 'calendar-group-art');
        toggle.append(graphic);
        toggle.addEventListener('click', () => {
            switchView(document.body.dataset.view === 'groups' ? 'calendar' : 'groups', toggle);
        });
        header.insertBefore(toggle, header.querySelector('.icon-button'));
        applyHeaderIcons();
        new MutationObserver(applyHeaderIcons).observe(header, {childList: true});
    }

    function applyProfileIcons() {
        const placeholders = document.querySelectorAll('#account-sheet-open > svg:not(.app-account-icon), #settings-account .settings-avatar > svg:not(.app-account-icon), .profile-photo-avatar > svg:not(.app-account-icon)');
        for (const placeholder of placeholders) {
            placeholder.replaceWith(icon(placeholder.closest('.profile-photo-avatar') ? 'AccountOutline' : 'MenuPerson', 'app-account-icon'));
        }
    }

    const workdayIcons = [
        ['work-night-count', 'PayNight', 'night'],
        ['work-daysp-count', 'PayOvertime', 'special-day'],
        ['work-nightsp-count', 'PayOvertime', 'special-night']
    ];
    for (const [field, name, tone] of workdayIcons) {
        const placeholder = document.querySelector('label[for="' + field + '"] > .payroll-shift-icon');
        if (!placeholder) continue;
        const tile = document.createElement('span');
        tile.className = 'app-payroll-icon';
        tile.dataset.tone = tone;
        tile.append(icon(name, 'payroll-shift-icon'));
        placeholder.replaceWith(tile);
    }
    const recap = document.querySelector('.payroll-recap-icon');
    if (recap) recap.replaceChildren(icon('CalendarStats', 'app-calendar-icon'));
    const mealNotifications = document.getElementById('today-menu-keyword-alerts');
    if (mealNotifications) {
        const graphic = icon('NotificationOff', 'app-notification-icon');
        graphic.firstElementChild.setAttribute('class', 'app-notification-inactive');
        const active = use('NotificationOn');
        active.setAttribute('class', 'app-notification-active');
        graphic.append(active);
        mealNotifications.replaceChildren(graphic);
    }

    function ready() {
        applyProfileIcons();
        applyMenuIcons();
        const menu = document.getElementById('view-all');
        if (menu) new MutationObserver(applyMenuIcons).observe(menu, {childList: true, subtree: true});
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once: true});
    else ready();
})();
