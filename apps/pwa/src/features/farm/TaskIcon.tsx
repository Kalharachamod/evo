import { Droplet, Eye, FlaskConical, ListTodo, Shovel, SprayCan } from 'lucide-react';
import { IconTile } from '@/components/ui';
import type { Task } from '@/types';

export function TaskIcon({ kind }: { kind: Task['kind'] }) {
  switch (kind) {
    case 'spray':
      return (
        <IconTile tone="amber" className="h-9 w-9">
          <SprayCan size={15} />
        </IconTile>
      );
    case 'fertilizer':
      return (
        <IconTile className="h-9 w-9">
          <FlaskConical size={15} />
        </IconTile>
      );
    case 'irrigation':
      return (
        <IconTile tone="sky" className="h-9 w-9">
          <Droplet size={15} />
        </IconTile>
      );
    case 'weeding':
      return (
        <IconTile className="h-9 w-9">
          <Shovel size={15} />
        </IconTile>
      );
    case 'monitoring':
      return (
        <IconTile tone="slate" className="h-9 w-9">
          <Eye size={15} />
        </IconTile>
      );
    default:
      return (
        <IconTile tone="slate" className="h-9 w-9">
          <ListTodo size={15} />
        </IconTile>
      );
  }
}
