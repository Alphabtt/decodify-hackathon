import { input } from '@/systems/InputManager';

type TouchAction = 'left' | 'right' | 'jump' | 'dash' | 'down';

interface TouchOptions {
  onPause: () => void;
  onMute: () => void;
}

/** Keep finger targets in CSS pixels so they stay usable at any canvas scale. */
export class TouchControls {
  private root = document.createElement('div');
  private mute = document.createElement('button');
  private releases: Array<() => void> = [];

  constructor(parent: HTMLElement, { onPause, onMute }: TouchOptions) {
    this.root.className = 'touch-controls';
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', 'Touch controls');

    const movement = document.createElement('div');
    movement.className = 'touch-move';
    movement.append(
      this.holdButton('Left', 'left'),
      this.holdButton('Right', 'right'),
      this.holdButton('Drop', 'down'),
    );

    const actions = document.createElement('div');
    actions.className = 'touch-act';
    actions.append(this.holdButton('Dash', 'dash'), this.holdButton('Jump', 'jump'));

    const tools = document.createElement('div');
    tools.className = 'touch-tools';
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.textContent = 'Pause';
    pause.addEventListener('click', onPause);
    this.mute.type = 'button';
    this.mute.addEventListener('click', onMute);
    tools.append(this.mute, pause);

    this.root.append(movement, actions, tools);
    parent.append(this.root);
    window.addEventListener('blur', this.releaseAll);
  }

  private holdButton(label: string, action: TouchAction): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.action = action;
    let pointer: number | undefined;

    const release = () => {
      if (pointer === undefined) return;
      const id = pointer;
      pointer = undefined;
      input.setTouch(action, false);
      button.classList.remove('is-held');
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    };

    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || pointer !== undefined) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointer = event.pointerId;
      input.setTouch(action, true);
      button.classList.add('is-held');
    });

    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(eventName, (event) => {
        if (event.pointerId === pointer) release();
      });
    }

    this.releases.push(release);
    return button;
  }

  private releaseAll = (): void => {
    this.releases.forEach((release) => release());
  };

  setVisible(visible: boolean): void {
    if (!visible) this.releaseAll();
    this.root.hidden = !visible;
  }

  setMuted(muted: boolean): void {
    this.mute.textContent = muted ? 'Audio off' : 'Audio on';
    this.mute.setAttribute('aria-label', muted ? 'Enable audio' : 'Mute audio');
  }

  destroy(): void {
    this.releaseAll();
    window.removeEventListener('blur', this.releaseAll);
    this.root.remove();
  }
}
