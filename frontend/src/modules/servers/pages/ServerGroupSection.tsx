import clsx from 'clsx';
import { ChevronDown, ChevronRight, FolderTree, Pencil, Trash2 } from 'lucide-react';
import type { ServerGroup } from './types';

interface GroupTreeProps {
  groups: ServerGroup[];
  level?: number;
  selectedGroupId: string | null;
  onSelectGroup: (id: string | null) => void;
  onEditGroup?: (group: ServerGroup) => void;
  onDeleteGroup?: (group: ServerGroup) => void;
}

export function GroupTree({
  groups,
  level = 0,
  selectedGroupId,
  onSelectGroup,
  onEditGroup,
  onDeleteGroup,
}: GroupTreeProps) {
  return (
    <div className={level > 0 ? 'ml-4' : ''}>
      {groups.map((group) => (
        <div key={group.id}>
          <div
            className={clsx(
              'flex items-center gap-2 py-1.5 px-2 rounded cursor-pointer transition-colors text-sm',
              selectedGroupId === group.id
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-background text-text-secondary',
            )}
            onClick={() => onSelectGroup(selectedGroupId === group.id ? null : group.id)}
          >
            {group.children && group.children.length > 0 ? (
              <ChevronDown className="w-3 h-3 flex-shrink-0" />
            ) : (
              <ChevronRight className="w-3 h-3 flex-shrink-0" />
            )}
            <FolderTree className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{group.name}</span>
            <span className="ml-auto flex items-center gap-1">
            {group.server_count !== undefined && group.server_count > 0 && (
              <span className="text-xs text-text-secondary">({group.server_count})</span>
            )}
              {onEditGroup && (
                <button
                  type="button"
                  title="编辑分组"
                  className="p-1 rounded hover:bg-background"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditGroup(group);
                  }}
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
              {onDeleteGroup && (
                <button
                  type="button"
                  title="删除分组"
                  className="p-1 rounded hover:bg-background"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteGroup(group);
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </span>
          </div>
          {group.children && group.children.length > 0 && (
            <GroupTree
              groups={group.children}
              level={level + 1}
              selectedGroupId={selectedGroupId}
              onSelectGroup={onSelectGroup}
              onEditGroup={onEditGroup}
              onDeleteGroup={onDeleteGroup}
            />
          )}
        </div>
      ))}
    </div>
  );
}
