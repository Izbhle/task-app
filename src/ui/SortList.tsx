import { type ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ArrowDown, ArrowUp } from "lucide-react";
import { Button, IconButton, Stack } from "@mui/material";

type Item = { id: string; title: string };
function SortRow({ item, children }: { item: Item; children: ReactNode }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      className="sortable"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <div className="handle">
        <IconButton
          {...attributes}
          {...listeners}
          ref={setActivatorNodeRef}
          aria-label={item.title + " verschieben"}
          tabIndex={-1}
          aria-describedby={undefined}
          aria-roledescription="Ziehgriff"
          sx={{ cursor: "grab" }}
        >
          <GripVertical size={18} />
        </IconButton>
      </div>
      {children}
    </div>
  );
}
export function SortList<T extends Item>({
  items,
  move,
  render,
}: {
  items: T[];
  move: (from: string, to: string) => void;
  render: (item: T, actions: ReactNode) => ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id)
          move(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {items.map((item, i) => (
          <SortRow key={item.id} item={item}>
            {render(
              item,
              <Stack
                direction="row"
                flexWrap="wrap"
                justifyContent="space-between"
              >
                <Button
                  size="small"
                  startIcon={<ArrowUp size={16} />}
                  disabled={!i}
                  onClick={() => move(item.id, items[i - 1].id)}
                >
                  Nach oben
                </Button>
                <Button
                  size="small"
                  startIcon={<ArrowDown size={16} />}
                  disabled={i === items.length - 1}
                  onClick={() => move(item.id, items[i + 1].id)}
                >
                  Nach unten
                </Button>
              </Stack>,
            )}
          </SortRow>
        ))}
      </SortableContext>
    </DndContext>
  );
}
