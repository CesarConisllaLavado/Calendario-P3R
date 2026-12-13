import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'p3-view-header',
  standalone: true,
  templateUrl: './p3-view-header.html',
  styleUrl: './p3-view-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class P3ViewHeaderComponent {
  readonly title = input.required<string>();
  readonly accent = input.required<string>();
  readonly forceLong = input<boolean>(false);

  readonly isLong = computed(() => this.forceLong() || this.title().length >= 9);
}
