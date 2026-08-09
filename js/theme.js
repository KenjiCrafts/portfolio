// permanentdark theme 
function applyTheme() {
    document.documentElement.setAttribute('data-theme', 'custom-night'); 
    document.documentElement.classList.add('dark-theme');
}

document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
});
