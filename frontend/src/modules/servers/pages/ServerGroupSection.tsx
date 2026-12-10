import clsx from 'clsx';
import { ChevronDown, ChevronRight, FolderTree, Pencil, Trash2 } from 'lucide-react';
import type { ServerGroup } from './types';

interface GroupTreeProps {
  groups: ServerGroup[];
  level?: number;
  selectedGroupId: string | null;
  onSelectGroup: (id: string | null) => void;
  managing?: boolean;
  onEditGroup?: (group: ServerGroup) => void;
  onDeleteGroup?: (group: ServerGroup) => void;
}

export function GroupTree({
  groups,
  level = 0,
  selectedGroupId,
  onSelectGroup,
  managing = false,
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
            <span className="group/name relative min-w-0">
              <span className="block truncate">{group.name}</span>
              <span className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden whitespace-nowrap rounded border border-border bg-surface px-2 py-1 text-xs text-text-secondary shadow-sm group-hover/name:block">
                点击分组筛选服务器
              </span>
            </span>
            {managing && (
              <span className="flex items-center gap-0.5 flex-shrink-0">
                {onEditGroup && (
                  <button
                    type="button"
                    title="编辑"
                    className="p-0.5 rounded text-text-secondary hover:text-text-primary hover:bg-background"
                    onClick={(event) => {
                      event.stopPropagation();
                      onEditGroup(group);
                    }}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
                {onDeleteGroup && (
                  <button
                    type="button"
                    title="删除"
                    className="p-0.5 rounded text-text-secondary hover:text-status-failed hover:bg-background"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDeleteGroup(group);
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}
            <span className="ml-auto flex items-center">
              {group.server_count !== undefined && group.server_count > 0 && (
                <span className="text-xs text-text-secondary">({group.server_count})</span>
              )}
            </span>
          </div>
          {group.children && group.children.length > 0 && (
            <GroupTree
              groups={group.children}
              level={level + 1}
              selectedGroupId={selectedGroupId}
              onSelectGroup={onSelectGroup}
              managing={managing}
              onEditGroup={onEditGroup}
              onDeleteGroup={onDeleteGroup}
            />
          )}
        </div>
      ))}
    </div>
  );
}
