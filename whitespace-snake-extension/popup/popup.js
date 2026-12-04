const startButton = document.getElementById('ext-start-btn');
const settingsButton = document.getElementById('ext-settings-btn');
const status = document.getElementById('status');

startButton.addEventListener('click', () => sendAction('PLAY_GAME', startButton));
settingsButton.addEventListener('click', () => sendAction('OPEN_SETTINGS', settingsButton));

function sendAction(type, button) {
  button.disabled = true;
  status.textContent = '';

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (chrome.runtime.lastError) {
      showError(chrome.runtime.lastError.message, button);
      return;
    }

    const activeTab = tabs[0];
    if (!activeTab || activeTab.id === undefined) {
      showError('No active tab found.', button);
      return;
    }

    chrome.tabs.sendMessage(activeTab.id, { type }, () => {
      if (chrome.runtime.lastError) {
        showError(chrome.runtime.lastError.message, button);
        return;
      }

      window.close();
    });
  });
}

function showError(message, button) {
  status.textContent = message;
  button.disabled = false;
}
