import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'p3-modal',
  standalone: true,
  templateUrl: './p3-modal.html',
  styleUrl: './p3-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class P3ModalComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly wide = input<boolean>(false);
  readonly closed = output<void>();

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }
}
