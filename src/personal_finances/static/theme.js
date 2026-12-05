// Runs independently from main.js so other UI code cannot interrupt theme changes.
document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;
    const status = document.getElementById('theme-saving-status');
    toggle.checked = document.documentElement.dataset.theme !== 'light';

    toggle.addEventListener('change', async () => {
        const previous = document.documentElement.dataset.theme || 'dark';
        const selected = toggle.checked ? 'dark' : 'light';
        document.documentElement.dataset.theme = selected;
        toggle.disabled = true;
        status.textContent = 'Saving preference…';
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]').content;
            const response = await fetch('/settings/appearance', {
                method: 'POST',
                headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf},
                body: JSON.stringify({theme: selected}),
            });
            if (!response.ok) throw new Error('Settings could not be saved');
            status.textContent = 'Your preference is saved automatically.';
        } catch (error) {
            document.documentElement.dataset.theme = previous;
            toggle.checked = previous === 'dark';
            status.textContent = 'Could not save the theme. Please try again.';
        } finally {
            toggle.disabled = false;
        }
    });
});
