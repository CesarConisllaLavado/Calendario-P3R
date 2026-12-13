import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AccentType } from '../../../core/models/calendar.models';

@Component({
  selector: 'p3-progress-bar',
  standalone: true,
  templateUrl: './p3-progress-bar.html',
  styleUrl: './p3-progress-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class P3ProgressBarComponent {
  readonly percent = input.required<number>();
  readonly accent = input<AccentType>('cyan');
  readonly height = input<number>(7);
}
