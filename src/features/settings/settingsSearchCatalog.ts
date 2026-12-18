import type { SettingsTab } from './SettingsDialog'

export interface SettingsSearchDefinition {
  tab: SettingsTab
  labelKey: string
  sectionKey?: string
  targetKey?: string
  fallbackKey?: string
  contextKey?: string
}

export interface SearchMenuItem {
  id: string
  label: string
  tabLabel: string
  description?: string
  searchText?: string
}

export interface SettingsSearchItem extends SearchMenuItem {
  tab: SettingsTab
  targetLabel: string
  fallbackLabel?: string
  targetContext?: string
}

// Most labels have a matching *Desc. These rows use different keys in the actual settings UI.
const descriptionKeys: Record<string, string> = {
  'providers.connectedTitle': 'providers.connectedDesc',
  'chat.latestOnly': 'chat.showLatestOnly',
  'chat.agent': 'chat.showAgent',
  'chat.model': 'chat.showModel',
  'chat.tokens': 'chat.showTokenUsage',
  'chat.cache': 'chat.showCacheHit',
  'chat.cost': 'chat.showApiCost',
  'chat.duration': 'chat.showResponseTime',
  'chat.totalDuration': 'chat.showTurnElapsed',
  'chat.completedAt': 'chat.showCompletedAt',
  'notifications.notificationsLabel': 'notifications.notifyWhenComplete',
  'notifications.toastNotifications': 'notifications.toastDesc',
  'service.binaryPath': 'service.binaryPathHelp',
  'config.sourceTitle': 'config.sourceDesc',
  'keybindings.title': 'keybindings.clickToRebind',
  'about.versionCardTitle': 'about.versionCardDesc',
  'about.backupCardTitle': 'about.backupCardDesc',
}

export function settingDescriptionKey(labelKey: string) {
  return descriptionKeys[labelKey] ?? `${labelKey}Desc`
}

const definitions = (tab: SettingsTab, labelKeys: string[], sectionKey?: string): SettingsSearchDefinition[] =>
  labelKeys.map(labelKey => ({ tab, labelKey, sectionKey }))

export const SETTINGS_SEARCH_DEFINITIONS: SettingsSearchDefinition[] = [
  ...definitions('servers', ['servers.connections']),
  ...definitions('models', ['models.visibility']),
  ...definitions('providers', ['providers.connectedTitle', 'providers.popularTitle']),
  ...definitions('agent', [
    'agent.behavior',
    'agent.toolInteraction',
  ]),
  ...definitions('agent', [
    'chat.alwaysAllowMode',
    'chat.approvePendingOnFullAuto',
    'chat.queueFollowupMessages',
  ], 'agent.behavior'),
  ...definitions('agent', [
    'chat.immersiveMode',
    'chat.inlineToolRequests',
    'chat.descriptiveToolSteps',
    'chat.processCollapse',
    'chat.showTimelineNotices',
    'chat.showTurnDiff',
    'chat.showQueuedCompaction',
    'chat.compactInlinePermission',
    'chat.compactionAutoCollapse',
    'chat.queueAutoCollapse',
    'chat.toolCardStyle',
  ], 'agent.toolInteraction'),
  ...definitions('chat', [
    'chat.pathsFormatting',
    'chat.conversationExperience',
    'chat.stepFinishInfo',
    'chat.streamRendering',
  ]),
  ...definitions('chat', ['chat.externalDropMentionMode'], 'chat.pathsFormatting'),
  ...definitions('chat', [
    'chat.collapseLongMessages',
    'chat.renderUserMarkdown',
    'chat.renderHtmlContent',
    'chat.markdownCodeFold',
    'chat.outlineCurrentHighlight',
    'chat.actionsOnLatestAssistantOnly',
    'chat.desktopCollapsedInputDock',
    'chat.composerSelectorStyle',
    'chat.thinkingDisplay',
  ], 'chat.conversationExperience'),
  ...definitions('chat', ['chat.streamPacing', 'chat.streamFade'], 'chat.streamRendering'),
  ...definitions('chat', [
    'chat.latestOnly',
    'chat.agent',
    'chat.model',
    'chat.tokens',
    'chat.cache',
    'chat.cost',
    'chat.duration',
    'chat.totalDuration',
    'chat.completedAt',
  ], 'chat.stepFinishInfo'),
  {
    tab: 'chat',
    labelKey: 'chat.completedAtFormat',
    sectionKey: 'chat.stepFinishInfo',
    fallbackKey: 'chat.completedAt',
  },
  ...definitions('workspace', [
    'workspace.layout',
    'workspace.terminal',
    'workspace.sidebar',
  ]),
  ...definitions('workspace', [
    'appearance.wideMode',
    'appearance.wakeLock',
    'appearance.codeWordWrap',
    'workspace.manualTerminalTitles',
    'appearance.diffStyle',
  ], 'workspace.layout'),
  ...definitions('workspace', [
    'workspace.terminalCopyOnSelect',
    'workspace.terminalRightClickPaste',
  ], 'workspace.terminal'),
  ...definitions('workspace', [
    'appearance.folderStyleRecents',
    'appearance.folderStyleRecentsShowDiff',
    'appearance.showChildSessions',
  ], 'workspace.sidebar'),
  ...definitions('appearance', [
    'appearance.themePresets',
    'appearance.customCss',
    'appearance.display',
    'appearance.codeBlockThemes',
  ]),
  ...definitions('appearance', ['appearance.savedOverrides'], 'appearance.customCss'),
  ...definitions('appearance', [
    'appearance.colorMode',
    'appearance.glassEffect',
    'appearance.uiFontScale',
    'appearance.codeFontScale',
    'appearance.language',
  ], 'appearance.display'),
  ...definitions('appearance', ['appearance.codeBlockThemeLight', 'appearance.codeBlockThemeDark'], 'appearance.codeBlockThemes'),
  {
    tab: 'notifications',
    labelKey: 'notifications.notificationsLabel',
    fallbackKey: 'notifications.systemNotifications',
  },
  ...definitions('notifications', [
    'notifications.systemNotifications',
    'notifications.inAppAlerts',
    'notifications.soundSettings',
  ]),
  ...definitions('notifications', ['notifications.toastNotifications'], 'notifications.inAppAlerts'),
  {
    tab: 'notifications',
    labelKey: 'notifications.testNotification',
    fallbackKey: 'notifications.systemNotifications',
  },
  {
    tab: 'notifications',
    labelKey: 'notifications.notificationTypes',
    fallbackKey: 'notifications.systemNotifications',
  },
  ...['eventCompleted', 'eventPermission', 'eventQuestion', 'eventError'].flatMap(label => [
    {
      tab: 'notifications' as const,
      labelKey: `notifications.${label}`,
      contextKey: 'notifications.notificationTypes',
      fallbackKey: 'notifications.systemNotifications',
    },
    {
      tab: 'notifications' as const,
      labelKey: `notifications.${label}`,
      contextKey: 'notifications.eventSounds',
      fallbackKey: 'notifications.soundSettings',
    },
  ]),
  ...['soundEnabled', 'currentSessionSound', 'volume', 'eventSounds'].map(label => ({
    tab: 'notifications' as const,
    labelKey: `notifications.${label}`,
    fallbackKey: 'notifications.soundSettings',
  })),
  ...definitions('service', [
    'service.localService',
  ]),
  ...definitions('service', [
    'service.binaryPath',
    'service.autoStart',
    'service.serviceStatus',
    'service.envVars',
  ], 'service.localService'),
  ...definitions('service', [
    'service.remoteAccess',
    'service.configTitle',
  ]),
  ...definitions('config', ['config.sourceTitle']),
  ...definitions('keybindings', ['keybindings.title']),
  ...[
    'openSettings',
    'openProject',
    'commandPalette',
    'toggleSidebar',
    'toggleRightPanel',
    'focusInput',
    'newSession',
    'previousSession',
    'nextSession',
    'focusNextPane',
    'focusPrevPane',
    'splitRight',
    'splitDown',
    'closePane',
    'togglePaneFullscreen',
    'toggleTerminal',
    'newTerminal',
    'terminalCopySelection',
    'terminalPaste',
    'selectModel',
    'toggleAgent',
    'sendMessage',
    'cancelMessage',
    'copyLastResponse',
    'toggleFullAuto',
  ].map(label => ({ tab: 'keybindings' as const, labelKey: `commands:${label}` })),
  ...definitions('about', ['about.versionCardTitle', 'about.backupCardTitle']),
  ...definitions('about', ['about.checkNow'], 'about.versionCardTitle'),
  ...definitions('about', ['about.exportBackup', 'about.importBackup'], 'about.backupCardTitle'),
]

function normalizeSearchText(value: string) {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ')
}

export function filterSettingsSearchItems<T extends SearchMenuItem>(items: T[], query: string): T[] {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) return []

  return items
    .map((item, index) => {
      const label = normalizeSearchText(item.label)
      const tabLabel = normalizeSearchText(item.tabLabel)
      const description = normalizeSearchText(item.description ?? '')
      const extra = normalizeSearchText(item.searchText ?? '')
      const rank = label === normalizedQuery ? 0 : label.startsWith(normalizedQuery) ? 1 : label.includes(normalizedQuery) ? 2 : tabLabel.includes(normalizedQuery) ? 3 : description.includes(normalizedQuery) ? 4 : extra.includes(normalizedQuery) ? 5 : -1
      return { item, index, rank }
    })
    .filter(result => result.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(result => result.item)
}
