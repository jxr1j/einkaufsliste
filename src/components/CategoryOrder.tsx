import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { categoryLabel, type CategoryId } from '../domain/categories';

interface Props {
  order: CategoryId[];
  onChange: (order: CategoryId[]) => void;
}

const GERMAN = {
  screenReaderInstructions: {
    draggable: 'Leertaste drücken, mit den Pfeiltasten verschieben, nochmals Leertaste zum Ablegen, Escape zum Abbrechen.',
  },
  announcements: {
    onDragStart: ({ active }: { active: { id: unknown } }) => `${categoryLabel(active.id as CategoryId)} angehoben.`,
    onDragOver: () => undefined,
    onDragEnd: ({ active }: { active: { id: unknown } }) => `${categoryLabel(active.id as CategoryId)} abgelegt.`,
    onDragCancel: () => 'Abgebrochen.',
  },
};

export function CategoryOrder({ order, onChange }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const dragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange(arrayMove(order, order.indexOf(active.id as CategoryId), order.indexOf(over.id as CategoryId)));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={GERMAN}
      onDragEnd={dragEnd}
    >
      <SortableContext items={order} strategy={verticalListSortingStrategy}>
        <ul className="space-y-1">
          {order.map((id) => (
            <Row key={id} id={id} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({ id }: { id: CategoryId }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex min-h-12 items-center rounded-xl bg-stone-100 pl-4 dark:bg-stone-800 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      <span className="flex-1">{categoryLabel(id)}</span>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${categoryLabel(id)} verschieben`}
        className="muted flex size-12 cursor-grab touch-none items-center justify-center"
      >
        <GripVertical />
      </button>
    </li>
  );
}
