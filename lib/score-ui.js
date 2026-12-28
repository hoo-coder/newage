import { saveScore } from './scores.js';

/**
 * 게임 종료 후 점수 저장 폼을 공통 saveScore 함수에 연결한다.
 */
export function bindScoreSave({
  game,
  startEvent,
  endEvent,
  panelId = 'score-save-panel',
  formId = 'score-save-form',
  scoreValueId = 'final-score-value',
  nicknameInputId = 'nickname-input',
  saveBtnId = 'save-score-btn',
  statusId = 'save-score-status',
}) {
  const panelEl = document.getElementById(panelId);
  const formEl = document.getElementById(formId);
  const finalScoreEl = document.getElementById(scoreValueId);
  const nicknameInput = document.getElementById(nicknameInputId);
  const saveBtn = document.getElementById(saveBtnId);
  const statusEl = document.getElementById(statusId);

  if (!panelEl || !formEl || !finalScoreEl || !nicknameInput || !saveBtn || !statusEl) {
    return;
  }

  let isGameOver = false;
  let finalScore = 0;
  let isSaving = false;
  let isSaved = false;

  function resetPanel(show) {
    isSaving = false;
    isSaved = false;
    nicknameInput.disabled = false;
    saveBtn.disabled = false;
    saveBtn.textContent = '점수 저장';
    statusEl.textContent = '';
    delete statusEl.dataset.tone;
    panelEl.hidden = !show;
  }

  document.addEventListener(startEvent, () => {
    isGameOver = false;
    finalScore = 0;
    resetPanel(false);
  });

  document.addEventListener(endEvent, (event) => {
    isGameOver = true;
    finalScore = Math.max(0, Math.trunc(Number(event.detail?.score) || 0));
    finalScoreEl.textContent = finalScore.toLocaleString('ko-KR');
    resetPanel(true);
  });

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isGameOver || isSaving || isSaved) {
      return;
    }

    const nickname = nicknameInput.value.trim();
    if (!nickname) {
      statusEl.textContent = '별명을 입력해 주세요.';
      statusEl.dataset.tone = 'error';
      nicknameInput.focus();
      return;
    }

    isSaving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중...';
    statusEl.textContent = '';
    delete statusEl.dataset.tone;

    try {
      await saveScore(nickname, game, finalScore);
      isSaved = true;
      nicknameInput.disabled = true;
      saveBtn.textContent = '저장 완료';
      statusEl.textContent = '점수가 저장되었습니다.';
      statusEl.dataset.tone = 'success';
    } catch (error) {
      saveBtn.disabled = false;
      saveBtn.textContent = '점수 저장';
      statusEl.textContent = error?.message || '점수 저장에 실패했습니다.';
      statusEl.dataset.tone = 'error';
    } finally {
      isSaving = false;
    }
  });
}
