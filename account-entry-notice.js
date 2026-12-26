(() => {
    'use strict';
    // Do not store a birth date, or intercept logout, recovery or account deletion.
    document.addEventListener('click', event => {
        const link = event.target.closest?.('a:is(#welcome-google-login,#welcome-apple-login,#account-login,#apple-login,#google-sync-login,#cloud-login)');
        if (!link || event.defaultPrevented || link.hidden) return;
        if (!window.confirm('계정 연결은 만 14세부터 이용할 수 있어요. 생년월일은 저장하지 않아요.\n만 14세 이상이면 확인을 눌러 주세요.')) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);
})();
