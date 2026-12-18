import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../components/ui/Dialog'
import {
  SunIcon,
  GlobeIcon,
  AgentIcon,
  CpuIcon,
  KeyboardIcon,
  CloseIcon,
  BellIcon,
  PlugIcon,
  MessageSquareIcon,
  LayersIcon,
  QuestionIcon,
  CogIcon,
  KeyIcon,
  ChevronRightIcon,
} from '../../components/Icons'
import { useIsMobile } from '../../hooks'
import { isTauri } from '../../utils/tauri'
import { KeybindingsSection } from './KeybindingsSection'
import { AgentSettings } from './components/AgentSettings'
import { AppearanceSettings } from './components/AppearanceSettings'
import { AboutSettings } from './components/AboutSettings'
import { ChatSettings } from './components/ChatSettings'
import { ModelsSettings } from './components/ModelsSettings'
import { ProvidersSettings } from './components/ProvidersSettings'
import { NotificationSettings } from './components/NotificationSettings'
import { ServiceSettings } from './components/ServiceSettings'
import { ServersSettings } from './components/ServersSettings'
import { WorkspaceSettings } from './components/WorkspaceSettings'
import { ConfigSettings } from './components/ConfigSettings'
import { SettingsHighlight, SettingsHighlightProvider } from './components/SettingsUI'
import { SettingsSearch } from './SettingsSearch'
import {
  SETTINGS_SEARCH_DEFINITIONS,
  filterSettingsSearchItems,
  settingDescriptionKey,
  type SettingsSearchItem,
} from './settingsSearchCatalog'

// ============================================
// Types
// ============================================

export type SettingsTab =
  | 'agent'
  | 'appearance'
  | 'chat'
  | 'models'
  | 'providers'
  | 'notifications'
  | 'service'
  | 'config'
  | 'servers'
  | 'keybindings'
  | 'workspace'
  | 'about'

interface SettingsDialogProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: SettingsTab | 'general'
}

// ============================================
// Nav Tabs
// ============================================

const TAB_ICONS: Record<SettingsTab, React.ReactNode> = {
  servers: <GlobeIcon size={15} />,
  agent: <AgentIcon size={15} />,
  chat: <MessageSquareIcon size={15} />,
  models: <CpuIcon size={15} />,
  providers: <KeyIcon size={15} />,
  appearance: <SunIcon size={15} />,
  workspace: <LayersIcon size={15} />,
  notifications: <BellIcon size={15} />,
  service: <PlugIcon size={15} />,
  config: <CogIcon size={15} />,
  keybindings: <KeyboardIcon size={15} />,
  about: <QuestionIcon size={15} />,
}

const TAB_IDS: SettingsTab[] = [
  'servers',
  'models',
  'providers',
  'agent',
  'chat',
  'workspace',
  'appearance',
  'notifications',
  'service',
  'config',
  'keybindings',
  'about',
]

const TAB_LABEL_KEYS: Record<SettingsTab, string> = {
  servers: 'tabs.servers',
  agent: 'tabs.agent',
  chat: 'tabs.chat',
  models: 'tabs.models',
  providers: 'tabs.providers',
  appearance: 'tabs.appearance',
  workspace: 'tabs.workspace',
  notifications: 'tabs.notifications',
  service: 'tabs.service',
  config: 'tabs.config',
  keybindings: 'tabs.shortcuts',
  about: 'tabs.about',
}

const GROUP_DEFS: { labelKey: string; tabs: SettingsTab[] }[] = [
  { labelKey: 'groups.core', tabs: ['servers', 'models', 'providers', 'agent', 'chat', 'workspace', 'appearance', 'notifications'] },
  { labelKey: 'groups.advanced', tabs: ['service', 'config', 'keybindings', 'about'] },
]

// ============================================
// Tab Content Router
// ============================================

function TabContent({ tab }: { tab: SettingsTab }) {
  switch (tab) {
    case 'agent':
      return <AgentSettings />
    case 'appearance':
      return <AppearanceSettings />
    case 'chat':
      return <ChatSettings />
    case 'models':
      return <ModelsSettings />
    case 'providers':
      return <ProvidersSettings />
    case 'notifications':
      return <NotificationSettings />
    case 'service':
      return <ServiceSettings />
    case 'config':
      return <ConfigSettings />
    case 'servers':
      return <ServersSettings />
    case 'keybindings':
      return <KeybindingsSection />
    case 'workspace':
      return <WorkspaceSettings />
    case 'about':
      return <AboutSettings />
    default:
      return null
  }
}

// ============================================
// Main Settings Dialog
// ============================================

export function SettingsDialog({ isOpen, onClose, initialTab = 'servers' }: SettingsDialogProps) {
  const { t, i18n } = useTranslation(['settings', 'commands'])
  const isMobile = useIsMobile()
  const isTauriDesktop = isTauri() && !isMobile
  const scrollRef = useRef<HTMLDivElement>(null)
  const highlightFrameRef = useRef<number | null>(null)
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const normalizeTab = useCallback((next: SettingsDialogProps['initialTab']): SettingsTab => {
    if (!next || next === 'general') return 'servers'
    return next
  }, [])
  const [tab, setTab] = useState<SettingsTab>(normalizeTab(initialTab))
  const [query, setQuery] = useState('')
  const [showResults, setShowResults] = useState(false)

  // Only platform availability restricts the catalog; never filter a previously filtered list.
  const visibleTabIds = useMemo(
    () => (isTauriDesktop ? TAB_IDS : TAB_IDS.filter(id => id !== 'service')),
    [isTauriDesktop],
  )

  const availableTabs = useMemo(
    () =>
      visibleTabIds.map(id => ({
        id,
        label: t(TAB_LABEL_KEYS[id]),
        description: t(`${TAB_LABEL_KEYS[id]}Desc`),
        icon: TAB_ICONS[id],
      })),
    [visibleTabIds, t],
  )

  const searchItems = useMemo<SettingsSearchItem[]>(() => {
    const tabsById = new Map(availableTabs.map(availableTab => [availableTab.id, availableTab]))
    return SETTINGS_SEARCH_DEFINITIONS.flatMap(definition => {
      const visibleTab = tabsById.get(definition.tab)
      if (!visibleTab) return []
      const descriptionKey = settingDescriptionKey(definition.labelKey)
      const sectionKey = definition.sectionKey ?? definition.fallbackKey
      const aliases = definition.labelKey === 'appearance.folderStyleRecents'
        ? [t('chat.sidebarRecents'), t('chat.sidebarRecentsDesc')]
        : []
      return [
        {
          id: `${definition.tab}:${definition.labelKey}:${definition.contextKey ?? ''}`,
          tab: definition.tab,
          label: t(definition.labelKey),
          description: i18n.exists(descriptionKey, { ns: 'settings' }) ? t(descriptionKey) : undefined,
          searchText: [visibleTab.description, sectionKey && t(sectionKey), ...aliases].filter(Boolean).join(' '),
          tabLabel: definition.contextKey ? `${visibleTab.label} · ${t(definition.contextKey)}` : visibleTab.label,
          targetLabel: t(definition.targetKey ?? definition.labelKey),
          fallbackLabel: definition.fallbackKey ? t(definition.fallbackKey) : undefined,
          targetContext: definition.contextKey ? t(definition.contextKey) : undefined,
        },
      ]
    })
  }, [t, i18n, availableTabs])

  const matches = useMemo(() => filterSettingsSearchItems(searchItems, query), [searchItems, query])
  const resultsByTab = useMemo(() => {
    const groups = new Map<SettingsTab, SettingsSearchItem[]>()
    for (const item of matches) {
      const group = groups.get(item.tab) ?? []
      group.push(item)
      groups.set(item.tab, group)
    }
    return groups
  }, [matches])
  const visibleTabs = useMemo(
    () => query.trim() ? availableTabs.filter(({ id }) => resultsByTab.has(id)) : availableTabs,
    [availableTabs, query, resultsByTab],
  )
  const groupedTabs = useMemo(
    () =>
      GROUP_DEFS.map(group => ({
        label: t(group.labelKey),
        tabs: group.tabs
          .map(id => visibleTabs.find(visibleTab => visibleTab.id === id))
          .filter((visibleTab): visibleTab is (typeof visibleTabs)[number] => visibleTab != null),
      })).filter(group => group.tabs.length > 0),
    [t, visibleTabs],
  )
  const displayingResults = !!query.trim() && (showResults || !resultsByTab.has(tab))
  const focusableTab = visibleTabs.some(item => item.id === tab) ? tab : visibleTabs[0]?.id

  useEffect(() => {
    if (!isOpen) return

    const frameId = requestAnimationFrame(() => {
      const next = normalizeTab(initialTab)
      setTab(next)
      setQuery('')
      setShowResults(false)
    })

    return () => cancelAnimationFrame(frameId)
  }, [isOpen, initialTab, normalizeTab])

  useEffect(() => {
    if (availableTabs.some(t => t.id === tab)) return

    const frameId = requestAnimationFrame(() => {
      setTab(availableTabs[0]?.id || 'servers')
    })

    return () => cancelAnimationFrame(frameId)
  }, [tab, availableTabs])

  useEffect(() => {
    if (!isOpen) return
    const frameId = requestAnimationFrame(() => {
      document.getElementById(`settings-tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    return () => cancelAnimationFrame(frameId)
  }, [isOpen, tab])

  useEffect(
    () => () => {
      if (highlightFrameRef.current !== null) cancelAnimationFrame(highlightFrameRef.current)
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    },
    [],
  )

  useEffect(() => {
    if (isOpen) return
    if (highlightFrameRef.current !== null) {
      cancelAnimationFrame(highlightFrameRef.current)
      highlightFrameRef.current = null
    }
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current)
      highlightTimerRef.current = null
    }
    scrollRef.current?.querySelector('.settings-search-highlight')?.classList.remove('settings-search-highlight')
  }, [isOpen])

  // 切换 tab 时重置滚动位置
  const switchTab = useCallback((nextTab: SettingsTab) => {
    setShowResults(false)
    setTab(nextTab)
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: 0 })
    })
  }, [])

  const selectSearchItem = useCallback(
    (item: SettingsSearchItem) => {
      switchTab(item.tab)
      if (highlightFrameRef.current !== null) cancelAnimationFrame(highlightFrameRef.current)
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)

      highlightFrameRef.current = requestAnimationFrame(() => {
        highlightFrameRef.current = requestAnimationFrame(() => {
          highlightFrameRef.current = null
          const candidates = Array.from(scrollRef.current?.querySelectorAll<HTMLElement>('[data-setting-label]') ?? [])
          const matchingTargets = candidates.filter(
            candidate =>
              candidate.dataset.settingLabel === item.targetLabel &&
              (!item.targetContext || candidate.dataset.settingContext === item.targetContext),
          )
          const target =
            matchingTargets[0] ??
            candidates.find(candidate => candidate.dataset.settingLabel === item.fallbackLabel)
          if (!target) return

          scrollRef.current?.querySelector('.settings-search-highlight')?.classList.remove('settings-search-highlight')
          target.scrollIntoView({ block: 'center', behavior: 'smooth' })
          target.classList.add('settings-search-highlight')
          const focusTarget = Array.from(
            target.querySelectorAll<HTMLElement>(
              'button:not(:disabled):not([tabindex="-1"]), input:not(:disabled):not([type="hidden"]):not([tabindex="-1"]), select:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled):not([tabindex="-1"])',
            ),
          ).find(candidate => !candidate.closest('[hidden], .hidden, [aria-hidden="true"]'))
          if (target.matches('button:not(:disabled)')) {
            target.focus({ preventScroll: true })
          } else if (focusTarget) {
            focusTarget.focus({ preventScroll: true })
          } else {
            target.tabIndex = -1
            target.focus({ preventScroll: true })
            target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
          }
          highlightTimerRef.current = setTimeout(() => {
            target.classList.remove('settings-search-highlight')
            highlightTimerRef.current = null
          }, 1800)
        })
      })
    },
    [switchTab],
  )

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1
        const ids = visibleTabs.map(t => t.id)
        if (ids.length === 0) return
        const next = (ids.indexOf(focusableTab ?? ids[0]) + dir + ids.length) % ids.length
        switchTab(ids[next])
        requestAnimationFrame(() => {
          document.getElementById(`settings-tab-${ids[next]}`)?.focus()
        })
      }
    },
    [focusableTab, visibleTabs, switchTab],
  )

  const search = (
    <SettingsSearch
      items={searchItems}
      search={{
        query,
        matches,
        onChange: value => {
          setQuery(value)
          setShowResults(!!value.trim())
          scrollRef.current?.scrollTo({ top: 0 })
        },
      }}
      placeholder={t('search.placeholder')}
      clearLabel={t('search.clear')}
      noResultsLabel={t('search.noResults')}
      onSelect={selectSearchItem}
    />
  )

  // Keep the active settings form mounted while searching. The popup is a shortcut to the
  // ten best matches; the scrollable panel lets users browse every match, grouped by tab.
  const panel = (
    <div
      id={displayingResults ? 'settings-search-results' : `settings-panel-${tab}`}
      role={displayingResults ? 'region' : 'tabpanel'}
      aria-label={displayingResults ? t('search.placeholder') : undefined}
      aria-labelledby={displayingResults ? undefined : `settings-tab-${tab}`}
      ref={scrollRef}
      className={isMobile
        ? 'flex-1 min-h-0 py-3 px-4 overflow-y-auto custom-scrollbar overscroll-contain'
        : 'flex-1 min-w-0 min-h-0 overflow-y-auto custom-scrollbar px-7 pb-8 pt-10 xl:px-8'}
    >
      <SettingsHighlightProvider query={query}>
        <div hidden={displayingResults}>
          <TabContent tab={tab} />
        </div>
        {displayingResults && (
          <div className="space-y-5">
            {!matches.length && <p className="text-center text-[length:var(--fs-sm)] text-text-400">{t('search.noResults')}</p>}
            {Array.from(resultsByTab, ([id, items]) => (
              <section key={id} aria-label={t(TAB_LABEL_KEYS[id])}>
                <h2 className="mb-2 flex items-center gap-2 px-1 text-[length:var(--fs-sm)] font-semibold text-text-200">
                  {TAB_ICONS[id]}
                  <SettingsHighlight>{t(TAB_LABEL_KEYS[id])}</SettingsHighlight>
                </h2>
                {items.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSearchItem(item)}
                    className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-bg-200/50"
                  >
                    <span className="min-w-0 flex-1 text-[length:var(--fs-sm)] text-text-200">
                      <SettingsHighlight>{item.label}</SettingsHighlight>
                      {item.targetContext && <> · <SettingsHighlight>{item.targetContext}</SettingsHighlight></>}
                      {item.description && (
                        <span className="mt-0.5 line-clamp-2 text-[length:var(--fs-xs)] leading-relaxed text-text-400">
                          <SettingsHighlight>{item.description}</SettingsHighlight>
                        </span>
                      )}
                    </span>
                    <ChevronRightIcon size={12} className="mt-0.5 shrink-0 text-text-400" />
                  </button>
                ))}
              </section>
            ))}
          </div>
        )}
      </SettingsHighlightProvider>
    </div>
  )

  // 移动端：全屏体验，顶部 sticky tab
  if (isMobile) {
    return (
      <Dialog
        isOpen={isOpen}
        onClose={onClose}
        title=""
        ariaLabel={t('title')}
        width="100%"
        className="h-full"
        showCloseButton={false}
        rawContent
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Sticky Tabs — 无标题、无线条，与桌面端设计语言一致 */}
          <div className="shrink-0 pt-2">
            <div className="px-3 pb-2">{search}</div>
            <div
              role="tablist"
              aria-label={t('title')}
              onKeyDown={handleTabKeyDown}
              className="flex items-center gap-1 px-3 pb-2 overflow-x-auto scrollbar-none"
            >
              {visibleTabs.map(vt => (
                <button
                  key={vt.id}
                  id={`settings-tab-${vt.id}`}
                  type="button"
                  role="tab"
                  aria-selected={!displayingResults && vt.id === tab}
                  aria-controls={displayingResults ? 'settings-search-results' : `settings-panel-${vt.id}`}
                  tabIndex={vt.id === focusableTab ? 0 : -1}
                  onClick={() => switchTab(vt.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[length:var(--fs-md)] font-medium transition-colors whitespace-nowrap shrink-0
                    ${
                      !displayingResults && vt.id === tab
                        ? 'bg-bg-100/80 text-text-100'
                        : 'text-text-400 active:bg-bg-100/40'
                    }`}
                >
                  {vt.icon}
                  {vt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Content */}
          {panel}
        </div>
      </Dialog>
    )
  }

  // 桌面端：左侧导航 + 右侧内容
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title=""
      ariaLabel={t('title')}
      width="min(97vw, 1040px)"
      showCloseButton={false}
      rawContent
    >
      <div className="relative flex h-[min(90vh,820px)]">
        {/* 关闭按钮 — 绝对定位右上角，悬浮于内容之上，不占布局 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 hidden md:flex items-center justify-center w-7 h-7 rounded-md text-text-400/60 hover:text-text-200 hover:bg-bg-200/70 transition-colors"
          aria-label={t('closeSettings')}
          title={t('closeSettings')}
        >
          <CloseIcon size={16} />
        </button>

        {/* Left Nav — 与内容共享同一表面，仅靠留白和 active 胶囊区分 */}
        <nav
          aria-label={t('title')}
          className="w-[204px] xl:w-[228px] shrink-0 pt-10 pr-3 pl-6 xl:pl-7 pb-3 flex flex-col min-h-0"
        >
          <div className="mb-3 shrink-0">{search}</div>
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label={t('title')}
            onKeyDown={handleTabKeyDown}
            className="flex-1 min-h-0 overflow-y-auto scrollbar-none space-y-3.5 pb-2"
          >
            {groupedTabs.map(group => (
              <div key={group.label}>
                <div className="mb-1.5 px-2.5 text-[length:var(--fs-xxs)] font-semibold uppercase tracking-wider text-text-400/75">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.tabs.map(vt => {
                    const active = !displayingResults && vt.id === tab
                    return (
                      <button
                        key={vt.id}
                        id={`settings-tab-${vt.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-controls={displayingResults ? 'settings-search-results' : `settings-panel-${vt.id}`}
                        onClick={() => switchTab(vt.id)}
                        tabIndex={vt.id === focusableTab ? 0 : -1}
                        className={`w-full min-h-8 flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[length:var(--fs-md)] font-medium transition-colors ${
                          active ? 'bg-bg-200/70 text-text-100' : 'text-text-300 hover:bg-bg-200/40 hover:text-text-100'
                        }`}
                      >
                        <span className={active ? 'text-accent-main-100' : 'text-text-400'}>{vt.icon}</span>
                        <span className="truncate">{vt.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* 版本号与菜单图标左边缘对齐，弱化为辅助信息 */}
          <div className="shrink-0 mt-2 px-2.5">
            <div
              className="text-[length:var(--fs-xxs)] font-mono tabular-nums text-text-500/75 leading-snug truncate"
              title={t('version', { version: __APP_VERSION__ })}
            >
              v{__APP_VERSION__}
            </div>
          </div>
        </nav>

        {/* Right Content — 与 nav 同一表面，仅靠左侧留白分隔 */}
        {panel}
      </div>
    </Dialog>
  )
}
