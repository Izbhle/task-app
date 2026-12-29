import { useLocale } from "../i18n/LanguageProvider";
import { type ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type UniqueIdentifier,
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
  const { text } = useLocale();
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
          aria-label={text.moveNamed(item.title)}
          tabIndex={-1}
          aria-describedby={undefined}
          aria-roledescription={text.dragHandle}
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
  const { text } = useLocale();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  function title(id: UniqueIdentifier) {
    return items.find((item) => item.id === id)?.title;
  }
  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        screenReaderInstructions: { draggable: text.dragInstructions },
        announcements: {
          onDragStart({ active }) {
            const name = title(active.id);
            return name && text.dragStart(name);
          },
          onDragOver({ over }) {
            const name = over && title(over.id);
            return name ? text.dragOver(name) : text.dragOutside;
          },
          onDragEnd({ active, over }) {
            const name = title(active.id);
            const target = over && title(over.id);
            if (name)
              return target
                ? text.dragEnd(name, target)
                : text.dragCancel(name);
          },
          onDragCancel({ active }) {
            const name = title(active.id);
            return name && text.dragCancel(name);
          },
        },
      }}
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
                  {text.moveUp}
                </Button>
                <Button
                  size="small"
                  startIcon={<ArrowDown size={16} />}
                  disabled={i === items.length - 1}
                  onClick={() => move(item.id, items[i + 1].id)}
                >
                  {text.moveDown}
                </Button>
              </Stack>,
            )}
          </SortRow>
        ))}
      </SortableContext>
    </DndContext>
  );
}
