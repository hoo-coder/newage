import { currentMember } from './auth.js';
import { saveMemberScore } from './member-scores.js';

/**
 * 게임 종료 후 점수 저장 폼을 공통 saveMemberScore 함수에 연결한다.
 * 비회원은 1인용 플레이는 허용하되 점수 저장만 제한한다.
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
  let currentRunId = '';
  let isSaving = false;
  let isSaved = false;

  async function syncMemberState() {
    const member = await currentMember();
    if (!member?.user) {
      nicknameInput.value = '';
      nicknameInput.disabled = true;
      saveBtn.disabled = true;
      saveBtn.textContent = '회원 전용 저장';
      statusEl.textContent = '비회원은 1인용 플레이만 가능하며, 점수 저장은 로그인 후 이용할 수 있습니다.';
      statusEl.dataset.tone = 'info';
      return false;
    }
    if (!member.profile) {
      nicknameInput.value = '';
      nicknameInput.disabled = true;
      saveBtn.disabled = true;
      saveBtn.textContent = '프로필 필요';
      statusEl.textContent = '마이페이지에서 프로필을 완료한 뒤 점수를 저장하세요.';
      statusEl.dataset.tone = 'error';
      return false;
    }
    nicknameInput.value = member.profile.display_name;
    nicknameInput.readOnly = true;
    nicknameInput.disabled = false;
    saveBtn.disabled = isSaved;
    saveBtn.textContent = isSaved ? '저장 완료' : '점수 저장';
    return true;
  }

  function resetPanel(show) {
    isSaving = false;
    isSaved = false;
    statusEl.textContent = '';
    delete statusEl.dataset.tone;
    panelEl.hidden = !show;
  }

  document.addEventListener(startEvent, () => {
    isGameOver = false;
    finalScore = 0;
    currentRunId = '';
    resetPanel(false);
  });

  document.addEventListener(endEvent, async (event) => {
    isGameOver = true;
    finalScore = Math.max(0, Math.trunc(Number(event.detail?.score) || 0));
    currentRunId = crypto.randomUUID();
    finalScoreEl.textContent = finalScore.toLocaleString('ko-KR');
    resetPanel(true);
    await syncMemberState();
  });

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isGameOver || isSaving || isSaved || !currentRunId) {
      return;
    }

    const canSave = await syncMemberState();
    if (!canSave) {
      return;
    }

    isSaving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중...';
    statusEl.textContent = '';
    delete statusEl.dataset.tone;

    try {
      await saveMemberScore(game, finalScore, currentRunId);
      isSaved = true;
      saveBtn.textContent = '저장 완료';
      statusEl.textContent = '회원 점수가 저장되었습니다.';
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
