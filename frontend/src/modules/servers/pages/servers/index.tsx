import { useToast } from '../../../../contexts/ToastContext';
import api from '../../../../lib/api';
import { useServerActions } from '../useServerActions';
import { ServerListSection } from '../ServerListSection';
import { ServerFormModal } from '../ServerFormModal';
import { CommandSection } from '../CommandSection';
import { ComplianceSection } from '../ComplianceSection';
import { AiCommandSection } from '../AiCommandSection';
import type { ServerGroup } from '../types';
import { ServerToolbar } from './ServerToolbar';
import { ServerOpsDialog, type ServerOpsTab } from './ServerOpsDialog';
import { ServerGroupModal } from './ServerGroupModal';
import { ServerImportSection } from './ServerImportSection';
import { ServerDeleteConfirmModal } from './ServerDeleteConfirmModal';
import { ServerComplianceOptionsModal } from './ServerComplianceOptionsModal';
import { CommandHistorySection } from './CommandHistorySection';
import { ComplianceHistorySection } from './ComplianceHistorySection';

export default function Servers() {
  const toast = useToast();
  const actions = useServerActions();

  const {
    isModalOpen, setIsModalOpen,
    selectedServer, setSelectedServer,
    formData, setFormData,
    command, setCommand,
    commandResult, setCommandResult,
    complianceResults, setComplianceResults,
    isExecuting,
    isRunningCompliance,
    activeTab, setActiveTab,
    showComplianceOptions, setShowComplianceOptions,
    selectedTag, setSelectedTag,
    selectedGroupId, setSelectedGroupId,
    isImportModalOpen, setIsImportModalOpen,
    isGroupModalOpen, setIsGroupModalOpen,
    isDeleteConfirmOpen, setIsDeleteConfirmOpen,
    pendingDeleteServer, setPendingDeleteServer,
    isCollecting,
    isCollectingMetrics,
    // AI — isAiCommandModalOpen, setIsAiCommandModalOpen,
    isAiCommandModalOpen, setIsAiCommandModalOpen,
    aiCommandServer,
    aiPrompt, setAiPrompt,
    aiGeneratedCommand, setAiGeneratedCommand,
    aiCommandExplanation, setAiCommandExplanation,
    isAiGenerating, selectedAiAgent,
    showAiCommandConfirm, setShowAiCommandConfirm,
    aiGenerationError, setAiGenerationError,
    // SSH — selectedSshKeyId, setSelectedSshKeyId,
    selectedSshKeyId, setSelectedSshKeyId,
    sshKeySearchQuery, setSshKeySearchQuery,
    showSshKeyDropdown, setShowSshKeyDropdown,
    groupFormData, setGroupFormData, editingGroup, setEditingGroup,
    importData, setImportData, importResult,
    // Sidebar — showGroups, setShowGroups,
    showGroups, setShowGroups,
    // Tags — tagDropdownOpen, setTagDropdownOpen, tagInputRef, tagDropdownRef,
    tagDropdownOpen, setTagDropdownOpen, tagInputRef, tagDropdownRef,
    // Compliance options
    complianceOptions, setComplianceOptions,
    // Data
    agents, sshKeys, groupsData, servers, isLoading,
    allTags,
    filteredTagSuggestions,
    filteredServers,
    commandHistory,
    complianceHistory,
    // Tag utilities
    parseCurrentTags, addTagToInput, removeTag,
    // Handlers
    resetForm, handleSubmit, handleEdit, handleTestConnection,
    handleExecuteCommand, handleRunCompliance, startComplianceCheck,
    handleCollectInfo, handleAiGenerateCommand, handleExecuteAiCommand,
    confirmExecuteAiCommand, handleCollectAll, handleCollectMetrics,
    handleCollectAllMetrics, handleGroupSubmit, handleImport,
    openAiCommandForServer,
    // Mutations
    deleteMutation,
    // Nav
    navigate, queryClient,
  } = actions;

  const opsTab: ServerOpsTab | null =
    activeTab === 'command' ||
    activeTab === 'compliance' ||
    activeTab === 'command-history' ||
    activeTab === 'compliance-history'
      ? activeTab
      : null;

  const closeOpsDialog = () => setActiveTab('servers');

  const handleEditGroup = (group: ServerGroup) => {
    setEditingGroup(group);
    setGroupFormData({
      name: group.name,
      description: group.description || '',
      parent_id: group.parent_id || '',
    });
    setIsGroupModalOpen(true);
  };

  const handleDeleteGroup = async (group: ServerGroup) => {
    if (!window.confirm(`确定删除分组「${group.name}」？`)) return;
    try {
      await api.delete(`/server-groups/${group.id}`);
      queryClient.invalidateQueries({ queryKey: ['server-groups'] });
      queryClient.invalidateQueries({ queryKey: ['servers'] });
      if (selectedGroupId === group.id) setSelectedGroupId(null);
      toast.success('分组已删除');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除分组失败');
    }
  };

  return (
    <div className="h-full overflow-auto p-6">
      <div className="space-y-6">
        <ServerToolbar
          queryClient={queryClient}
          resetForm={resetForm}
          setSelectedServer={setSelectedServer}
          setIsModalOpen={setIsModalOpen}
        />

        <ServerListSection
          servers={servers || []}
          isLoading={isLoading}
          groupsData={groupsData}
          allTags={allTags}
          filteredServers={filteredServers}
          selectedTag={selectedTag}
          onSelectTag={setSelectedTag}
          selectedGroupId={selectedGroupId}
          onSelectGroupId={setSelectedGroupId}
          showGroups={showGroups}
          onToggleGroups={() => setShowGroups(!showGroups)}
          isCollecting={isCollecting}
          isCollectingMetrics={isCollectingMetrics}
          onCollectAll={handleCollectAll}
          onCollectAllMetrics={handleCollectAllMetrics}
          onOpenImport={() => {
            setIsImportModalOpen(true);
            setImportData('');
          }}
          onOpenGroupModal={() => {
            setEditingGroup(null);
            setGroupFormData({ name: '', description: '', parent_id: '' });
            setIsGroupModalOpen(true);
          }}
          onEditGroup={handleEditGroup}
          onDeleteGroup={handleDeleteGroup}
          onTestConnection={handleTestConnection}
          onCollectInfo={handleCollectInfo}
          onCollectMetrics={handleCollectMetrics}
          onEdit={handleEdit}
          onDelete={(id, name) => {
            setPendingDeleteServer({ id, name });
            setIsDeleteConfirmOpen(true);
          }}
          onOpenAiCommand={openAiCommandForServer}
          onSelectForCommand={(server) => {
            setSelectedServer(server);
            setCommandResult(null);
            setCommand('');
            setActiveTab('command');
          }}
          onRunCompliance={(server) => {
            setSelectedServer(server);
            setComplianceResults(null);
            setActiveTab('compliance');
          }}
          onViewCommandHistory={(server) => {
            setSelectedServer(server);
            setCommandResult(null);
            setComplianceResults(null);
            setActiveTab('command-history');
          }}
          onViewComplianceHistory={(server) => {
            setSelectedServer(server);
            setCommandResult(null);
            setComplianceResults(null);
            setActiveTab('compliance-history');
          }}
        />

        {opsTab && selectedServer && (
          <ServerOpsDialog
            server={selectedServer}
            activeTab={opsTab}
            onTabChange={setActiveTab}
            onClose={closeOpsDialog}
          >
            {opsTab === 'command' && (
              <CommandSection
                selectedServer={selectedServer}
                command={command}
                onCommandChange={setCommand}
                commandResult={commandResult}
                onClearResult={() => setCommandResult(null)}
                isExecuting={isExecuting}
                onExecute={handleExecuteCommand}
              />
            )}
            {opsTab === 'compliance' && (
              <ComplianceSection
                selectedServer={selectedServer}
                isRunningCompliance={isRunningCompliance}
                complianceResults={complianceResults}
                complianceOptions={complianceOptions}
                onComplianceOptionsChange={setComplianceOptions as unknown as (fn: (prev: { useAI: boolean; concurrency: number }) => { useAI: boolean; concurrency: number }) => void}
                onRunCompliance={handleRunCompliance}
                onStartCheck={startComplianceCheck}
              />
            )}
            {opsTab === 'command-history' && (
              <CommandHistorySection
                selectedServer={selectedServer}
                commandHistory={commandHistory}
              />
            )}
            {opsTab === 'compliance-history' && (
              <ComplianceHistorySection
                selectedServer={selectedServer}
                complianceHistory={complianceHistory}
              />
            )}
          </ServerOpsDialog>
        )}

        {/* ========== Modals ========== */}

        <ServerFormModal
          isOpen={isModalOpen}
          selectedServer={selectedServer}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleSubmit}
          onClose={() => {
            setIsModalOpen(false);
            resetForm();
            setSelectedServer(null);
          }}
          resetForm={resetForm}
          parseCurrentTags={parseCurrentTags}
          getLastTagFragment={() => {
            const raw = formData.tags;
            const lastCommaIndex = raw.lastIndexOf(',');
            return lastCommaIndex >= 0 ? raw.substring(lastCommaIndex + 1).trim() : (raw || '').trim();
          }}
          addTagToInput={addTagToInput}
          removeTag={removeTag}
          tagDropdownOpen={tagDropdownOpen}
          setTagDropdownOpen={setTagDropdownOpen}
          tagInputRef={tagInputRef}
          tagDropdownRef={tagDropdownRef}
          filteredTagSuggestions={filteredTagSuggestions}
          allTags={allTags}
          sshKeys={sshKeys}
          sshKeySearchQuery={sshKeySearchQuery}
          onSshKeySearchQueryChange={setSshKeySearchQuery}
          showSshKeyDropdown={showSshKeyDropdown}
          onShowSshKeyDropdownChange={setShowSshKeyDropdown}
          selectedSshKeyId={selectedSshKeyId}
          onSelectedSshKeyIdChange={setSelectedSshKeyId}
          navigate={navigate}
          groupsData={groupsData}
        />

        <ServerImportSection
          isOpen={isImportModalOpen}
          importData={importData}
          onImportDataChange={setImportData}
          importResult={importResult}
          onClose={() => setIsImportModalOpen(false)}
          onImport={handleImport}
        />

        <ServerGroupModal
          isOpen={isGroupModalOpen}
          editingGroup={editingGroup}
          groupFormData={groupFormData}
          onGroupFormDataChange={setGroupFormData}
          groupsData={groupsData}
          onClose={() => {
            setIsGroupModalOpen(false);
            setEditingGroup(null);
          }}
          onSubmit={handleGroupSubmit}
        />

        <AiCommandSection
          isOpen={isAiCommandModalOpen}
          aiCommandServer={aiCommandServer}
          aiPrompt={aiPrompt}
          onAiPromptChange={setAiPrompt}
          aiGeneratedCommand={aiGeneratedCommand}
          onAiGeneratedCommandChange={setAiGeneratedCommand}
          aiCommandExplanation={aiCommandExplanation}
          aiGenerationError={aiGenerationError}
          isAiGenerating={isAiGenerating}
          selectedAiAgent={selectedAiAgent}
          showAiCommandConfirm={showAiCommandConfirm}
          onClose={() => {
            setIsAiCommandModalOpen(false);
            setAiPrompt('');
            setAiGeneratedCommand('');
            setAiCommandExplanation('');
            setAiGenerationError('');
            setShowAiCommandConfirm(false);
          }}
          onGenerate={handleAiGenerateCommand}
          onExecute={handleExecuteAiCommand}
          onConfirmExecute={confirmExecuteAiCommand}
          onCancelConfirm={() => setShowAiCommandConfirm(false)}
        />

        <ServerDeleteConfirmModal
          isOpen={isDeleteConfirmOpen}
          serverName={pendingDeleteServer?.name || ''}
          onClose={() => {
            setIsDeleteConfirmOpen(false);
            setPendingDeleteServer(null);
          }}
          onConfirm={() => {
            if (pendingDeleteServer) {
              deleteMutation.mutate(pendingDeleteServer.id);
            }
          }}
        />

        <ServerComplianceOptionsModal
          isOpen={showComplianceOptions}
          selectedServer={selectedServer}
          complianceOptions={complianceOptions}
          onComplianceOptionsChange={setComplianceOptions as unknown as (updater: (prev: { useAI: boolean; concurrency: number }) => { useAI: boolean; concurrency: number }) => void}
          isRunningCompliance={isRunningCompliance}
          onClose={() => setShowComplianceOptions(false)}
          onStartCheck={startComplianceCheck}
        />
      </div>
    </div>
  );
}