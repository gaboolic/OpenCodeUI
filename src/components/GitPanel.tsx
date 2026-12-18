import { memo, useState, useEffect, useCallback, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  GitBranchIcon,
  RetryIcon,
  SpinnerIcon,
  CheckIcon,
  CloseIcon,
  AlertCircleIcon,
} from './Icons'
import { useVcsInfo } from '../hooks/useVcsInfo'
import { serverStore, subscribeServerStore } from '../store/serverStore'
import { getVcsDiff } from '../api/vcs'
import {
  stageFiles,
  unstageFiles,
  commitChanges,
  pushChanges,
  pullChanges,
  getLog,
  type ActionResult,
  type LogEntry,
} from '../api/git'
import type { FileDiff } from '../api/types'

interface GitPanelProps {
  directory?: string
  serverId?: string
}

// 固定到焦点会话的服务器；切换服务器或工作区时不复用旧的勾选、草稿和请求。
export const GitPanel = memo(function GitPanel({ directory, serverId }: GitPanelProps) {
  const { t } = useTranslation(['components', 'common'])
  const target = useSyncExternalStore(subscribeServerStore, () => serverId ?? serverStore.getActiveServerId())
  const endpoint = useSyncExternalStore(subscribeServerStore, () =>
    serverStore.getServer(target) ? serverStore.getServerBaseUrl(target) : null,
  )
  if (!directory || endpoint === null) {
    return (
      <div className="flex items-center justify-center h-full text-text-400 text-[length:var(--fs-sm)]">
        {t('gitPanel.selectProject')}
      </div>
    )
  }
  return <GitWorkspace key={JSON.stringify([target, endpoint, directory])} directory={directory} serverId={target} />
})

type Action = 'stage' | 'unstage' | 'commit' | 'push' | 'pull'

function GitWorkspace({ directory, serverId }: Required<GitPanelProps>) {
  const { t } = useTranslation(['components', 'common'])
  const { vcsInfo, refresh: refreshVcs } = useVcsInfo(directory, serverId)
  const [status, setStatus] = useState<FileDiff[]>([])
  const [log, setLog] = useState<LogEntry[]>([])
  const [commitMsg, setCommitMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [logFailed, setLogFailed] = useState(false)
  const [actionLoading, setActionLoading] = useState<Action | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
  const mounted = useRef(false)
  const busy = useRef(false)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    // 官方服务器未提供 log 时仍然显示 v2 工作区变更，不能误报“无变更”。
    const [diff, history] = await Promise.allSettled([
      getVcsDiff('working', directory, serverId),
      getLog(10, directory, serverId),
    ])
    if (!mounted.current || id !== requestId.current) return
    const changes = diff.status === 'fulfilled' ? diff.value : []
    const currentFiles = new Set(changes.map(item => item.file))
    setStatus(changes)
    setSelectedFiles(prev => new Set([...prev].filter(file => currentFiles.has(file))))
    setLoadFailed(diff.status === 'rejected')
    setLog(history.status === 'fulfilled' ? history.value : [])
    setLogFailed(history.status === 'rejected')
    setLoading(false)
  }, [directory, serverId])

  useEffect(() => {
    mounted.current = true
    void load()
    return () => {
      mounted.current = false
      requestId.current++
    }
  }, [load])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 3000)
    return () => clearTimeout(timer)
  }, [message])

  const disabled = loading || loadFailed || actionLoading !== null
  async function run(
    action: Action,
    request: () => Promise<ActionResult>,
    success: string,
    failure: string,
  ) {
    // 同一面板只允许一个写操作；同步闸门也能挡住连续的快捷键事件。
    if (disabled || busy.current) return
    busy.current = true
    setActionLoading(action)
    setMessage(null)
    try {
      const result = await request()
      if (!mounted.current) return
      if (!result.success) {
        setMessage({ type: 'error', text: result.output?.trim() || failure })
        return
      }
      setMessage({ type: 'success', text: success })
      if (action === 'commit') setCommitMsg('')
      refreshVcs()
      await load()
    } catch {
      if (mounted.current) setMessage({ type: 'error', text: failure })
    } finally {
      busy.current = false
      if (mounted.current) setActionLoading(null)
    }
  }

  const handleStage = (files: string[]) =>
    run('stage', () => stageFiles(files, directory, serverId), t('gitPanel.staged'), t('gitPanel.failedToStage'))
  const handleUnstage = (files: string[]) =>
    run('unstage', () => unstageFiles(files, directory, serverId), t('gitPanel.unstaged'), t('gitPanel.failedToUnstage'))
  const handleCommit = () => {
    const message = commitMsg.trim()
    if (!message) return
    return run('commit', () => commitChanges(message, directory, serverId), t('gitPanel.committed'), t('gitPanel.failedToCommit'))
  }
  const handlePush = () =>
    run('push', () => pushChanges(undefined, undefined, directory, serverId), t('gitPanel.pushed'), t('gitPanel.failedToPush'))
  const handlePull = () =>
    run('pull', () => pullChanges(undefined, undefined, directory, serverId), t('gitPanel.pulled'), t('gitPanel.failedToPull'))

  const toggleFile = useCallback((file: string) => {
    setSelectedFiles(prev => {
      const next = new Set(prev)
      if (next.has(file)) next.delete(file)
      else next.add(file)
      return next
    })
  }, [])

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border-200/50">
        <GitBranchIcon size={14} className="text-text-400" />
        <span className="text-[length:var(--fs-sm)] font-medium text-text-200">
          {vcsInfo?.branch?.current ?? t('gitPanel.noBranch')}
        </span>
        <div className="flex-1" />
        <button
          onClick={() => { refreshVcs(); void load() }}
          disabled={loading || actionLoading !== null}
          className="p-1.5 rounded-md text-text-400 hover:text-text-100 hover:bg-bg-200/50 transition-colors disabled:opacity-50"
          title={t('common:refresh')}
        >
          {loading ? <SpinnerIcon size={14} /> : <RetryIcon size={14} />}
        </button>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 text-[length:var(--fs-xs)] ${
            message.type === 'success' ? 'bg-success-100/10 text-success-100' : 'bg-danger-100/10 text-danger-100'
          }`}
        >
          {message.type === 'success' ? <CheckIcon size={12} /> : <AlertCircleIcon size={12} />}
          <span className="flex-1 break-words" role="status">{message.text}</span>
          <button aria-label={t('common:close')} onClick={() => setMessage(null)} className="p-0.5 hover:opacity-70">
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {/* Commit area */}
      <div className="px-3 py-2 border-b border-border-200/50 space-y-2">
        <textarea
          value={commitMsg}
          aria-label={t('gitPanel.commitPlaceholder')}
          disabled={actionLoading === 'commit'}
          onChange={e => setCommitMsg(e.target.value)}
          placeholder={t('gitPanel.commitPlaceholder')}
          rows={2}
          className="w-full resize-none bg-bg-200/50 border border-border-200 rounded-md px-2 py-1.5 text-[length:var(--fs-sm)] text-text-100 placeholder:text-text-500 outline-none focus:border-accent-main-100/50 transition-colors"
          onKeyDown={e => {
            if (!e.nativeEvent.isComposing && !e.repeat && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              void handleCommit()
            }
          }}
        />
        <div className="flex items-center gap-2">
          <button
            onClick={handleCommit}
            disabled={!commitMsg.trim() || disabled}
            className="flex-1 px-3 py-1.5 text-[length:var(--fs-sm)] font-medium bg-accent-main-100 text-white rounded-md hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {actionLoading === 'commit' ? (
              <span className="flex items-center justify-center gap-1.5">
                <SpinnerIcon size={13} /> {t('gitPanel.committing')}
              </span>
            ) : (
              t('gitPanel.commit')
            )}
          </button>
          <button
            onClick={handlePush}
            disabled={disabled}
            className="px-3 py-1.5 text-[length:var(--fs-sm)] bg-bg-200/50 text-text-200 rounded-md hover:bg-bg-200 transition-colors disabled:opacity-40"
            title={t('gitPanel.pushTooltip')}
          >
            {actionLoading === 'push' ? <SpinnerIcon size={13} /> : t('gitPanel.push')}
          </button>
          <button
            onClick={handlePull}
            disabled={disabled}
            className="px-3 py-1.5 text-[length:var(--fs-sm)] bg-bg-200/50 text-text-200 rounded-md hover:bg-bg-200 transition-colors disabled:opacity-40"
            title={t('gitPanel.pullTooltip')}
          >
            {actionLoading === 'pull' ? <SpinnerIcon size={13} /> : t('gitPanel.pull')}
          </button>
        </div>
      </div>

      {/* Changes list */}
      <div className="flex-1 min-h-24 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-full text-text-400 text-[length:var(--fs-sm)]">
            {t('gitPanel.loadingChanges')}
          </div>
        ) : loadFailed ? (
          <div role="alert" className="px-3 py-2 text-danger-100 text-[length:var(--fs-sm)]">
            {t('gitPanel.loadFailed')}
          </div>
        ) : status.length === 0 ? (
          <div className="flex items-center justify-center h-full text-text-400 text-[length:var(--fs-sm)]">
            {t('gitPanel.noChanges')}
          </div>
        ) : (
          <div className="py-1">
            {status.map(item => (
              <div
                key={item.file}
                className="flex items-center gap-2 px-3 py-1.5 hover:bg-bg-200/30 cursor-pointer transition-colors group"
                onClick={() => toggleFile(item.file)}
              >
                <input
                  type="checkbox"
                  aria-label={item.file}
                  checked={selectedFiles.has(item.file)}
                  onChange={() => toggleFile(item.file)}
                  className="rounded border-border-200 text-accent-main-100 focus:ring-accent-main-100/30"
                  onClick={e => e.stopPropagation()}
                />
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    item.status === 'added' ? 'bg-success-100' :
                    item.status === 'deleted' ? 'bg-danger-100' :
                    'bg-warning-100'
                  }`}
                />
                <span className="flex-1 text-[length:var(--fs-sm)] text-text-200 truncate">{item.file}</span>
                <span className="text-[length:var(--fs-xs)] text-text-500">
                  {item.additions > 0 && <span className="text-success-100">+{item.additions}</span>}
                  {item.deletions > 0 && <span className="text-danger-100 ml-1">-{item.deletions}</span>}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      void handleStage([item.file])
                    }}
                    disabled={disabled}
                    className="p-1 rounded text-text-400 hover:text-text-100 hover:bg-bg-200/50 transition-colors"
                    title={t('gitPanel.stageFile')}
                  >
                    <CheckIcon size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stage all / Unstage all */}
      {status.length > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-border-200/50">
          <button
            onClick={() => void handleStage(Array.from(selectedFiles.size > 0 ? selectedFiles : status.map(s => s.file)))}
            disabled={disabled}
            className="px-2.5 py-1 text-[length:var(--fs-xs)] bg-bg-200/50 text-text-300 rounded-md hover:bg-bg-200 transition-colors disabled:opacity-40"
          >
            {actionLoading === 'stage' ? t('gitPanel.staging') : selectedFiles.size ? t('gitPanel.stageSelected') : t('gitPanel.stageAll')}
          </button>
          <button
            onClick={() => void handleUnstage(Array.from(selectedFiles.size > 0 ? selectedFiles : status.map(s => s.file)))}
            disabled={disabled}
            className="px-2.5 py-1 text-[length:var(--fs-xs)] bg-bg-200/50 text-text-300 rounded-md hover:bg-bg-200 transition-colors disabled:opacity-40"
          >
            {actionLoading === 'unstage' ? t('gitPanel.unstaging') : selectedFiles.size ? t('gitPanel.unstageSelected') : t('gitPanel.unstageAll')}
          </button>
        </div>
      )}

      {/* Recent commits */}
      {logFailed && !loading && (
        <div role="status" className="px-3 py-2 text-text-400 text-[length:var(--fs-xs)]">
          {t('gitPanel.logFailed')}
        </div>
      )}
      {log.length > 0 && (
        <div className="shrink-0 max-h-40 overflow-y-auto border-t border-border-200/50">
          <div className="px-3 py-1.5 text-[length:var(--fs-xs)] font-medium text-text-500 uppercase tracking-wider">
            {t('gitPanel.recentCommits')}
          </div>
          <div className="pb-2">
            {log.map(entry => (
              <div key={entry.hash} className="flex items-center gap-2 px-3 py-1 text-[length:var(--fs-xs)] text-text-400">
                <span className="font-mono text-text-500 shrink-0">{entry.hash.slice(0, 7)}</span>
                <span className="truncate">{entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
