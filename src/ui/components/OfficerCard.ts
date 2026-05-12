import type { Officer, OfficerTask } from '../../models/Officer';

const TASK_LABEL: Record<OfficerTask, string> = {
  agriculture: '농업개발',
  commerce:    '상업개발',
  technology:  '기술개발',
  stability:   '치안유지',
  training:    '훈련',
  recruit:     '등용',
};

const TASK_KEYS: OfficerTask[] = ['agriculture', 'commerce', 'technology', 'stability', 'training'];

export class OfficerCard {
  readonly el: HTMLElement;
  private taskSelect: HTMLSelectElement;

  constructor(officer: Officer, onTaskChange: (task: OfficerTask | null) => void) {
    this.el = document.createElement('div');
    this.el.style.cssText = `
      background: rgba(40,30,15,0.95);
      border: 1px solid #8b6914;
      border-radius: 4px;
      padding: 8px;
      margin-bottom: 6px;
    `;

    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';

    const name = document.createElement('strong');
    name.textContent = officer.nameZh;
    name.style.cssText = 'color:#f5c842;font-size:14px;';

    const skills = document.createElement('span');
    skills.textContent = officer.skills.join(' ');
    skills.style.cssText = 'color:#a0c0ff;font-size:11px;';

    nameRow.append(name, skills);

    const stats = document.createElement('div');
    stats.style.cssText = 'font-size:11px;color:#c8b080;margin-bottom:6px;display:flex;gap:8px;';
    stats.innerHTML = `
      <span>통 ${officer.leadership}</span>
      <span>무 ${officer.war}</span>
      <span>지 ${officer.intelligence}</span>
      <span>정 ${officer.politics}</span>
      <span>매 ${officer.charisma}</span>
    `;

    this.taskSelect = document.createElement('select');
    this.taskSelect.style.cssText = `
      width: 100%;
      background: #1a1008;
      color: #e8d5a3;
      border: 1px solid #8b6914;
      font-family: serif;
      font-size: 12px;
      padding: 2px 4px;
    `;

    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = '— 명령 없음 —';
    this.taskSelect.appendChild(defaultOpt);

    for (const task of TASK_KEYS) {
      const opt = document.createElement('option');
      opt.value = task;
      opt.textContent = TASK_LABEL[task];
      if (officer.taskAssignment === task) opt.selected = true;
      this.taskSelect.appendChild(opt);
    }

    this.taskSelect.onchange = () => {
      const val = this.taskSelect.value;
      onTaskChange(val ? (val as OfficerTask) : null);
    };

    this.el.append(nameRow, stats, this.taskSelect);
  }

  refresh(officer: Officer): void {
    this.taskSelect.value = officer.taskAssignment ?? '';
  }
}
