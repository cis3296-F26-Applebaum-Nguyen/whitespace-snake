const startButton = document.getElementById('ext-start-btn');
const status = document.getElementById('status');

startButton.addEventListener('click', () => {
  startButton.disabled = true;
  status.textContent = '';

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (chrome.runtime.lastError) {
      showError(chrome.runtime.lastError.message);
      return;
    }

    const activeTab = tabs[0];
    if (!activeTab || activeTab.id === undefined) {
      showError('No active tab found.');
      return;
    }

    chrome.tabs.sendMessage(activeTab.id, { type: 'PLAY_GAME' }, () => {
      if (chrome.runtime.lastError) {
        showError(chrome.runtime.lastError.message);
        return;
      }

      window.close();
    });
  });
});

function showError(message) {
  status.textContent = message;
  startButton.disabled = false;
}
