// myOpenCode 的 Git 扩展尚未进入官方 promise SDK。使用相同的服务器、认证及
// location 约定访问配套的 v2 路由；不要用旧地址重试可能已成功的写操作。
import { serverStore } from '../store/serverStore'
import { locationParam } from './location'
import { requestServerJson } from './sdk'

export interface ActionResult {
  success: boolean
  output?: string
}

export interface LogEntry {
  hash: string
  message: string
}

type GitAction = 'stage' | 'unstage' | 'commit' | 'push' | 'pull'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isLogEntry(value: unknown): value is LogEntry {
  return isRecord(value) && typeof value.hash === 'string' && typeof value.message === 'string'
}

async function requestGit(
  action: GitAction | 'log',
  directory: string | undefined,
  serverId = serverStore.getActiveServerId(),
  body?: object,
  count?: number,
): Promise<unknown> {
  const location = locationParam(directory, serverId)
  // 面板只操作用户选中的项目，不能在目录失效时写到服务器的默认工作区。
  if (!location?.directory && action !== 'log') throw new Error('Missing Git directory')
  const query = new URLSearchParams()
  if (location?.directory) query.set('location[directory]', location.directory)
  if (count !== undefined) query.set('count', String(count))
  const response = await requestServerJson(serverId, `/api/vcs/${action}`, query, body)
  if (!isRecord(response) || !('data' in response)) throw new Error('Invalid Git response')
  return response.data
}

async function runAction(
  action: GitAction,
  body: object,
  directory?: string,
  serverId?: string,
): Promise<ActionResult> {
  const data = await requestGit(action, directory, serverId, body)
  if (!isRecord(data) || typeof data.success !== 'boolean') throw new Error('Invalid Git result')
  return { success: data.success, output: typeof data.output === 'string' ? data.output : undefined }
}

export async function stageFiles(files: string[], directory?: string, serverId?: string): Promise<ActionResult> {
  if (!files.length) throw new Error('No files selected')
  return runAction('stage', { files }, directory, serverId)
}

export async function unstageFiles(files: string[], directory?: string, serverId?: string): Promise<ActionResult> {
  if (!files.length) throw new Error('No files selected')
  return runAction('unstage', { files }, directory, serverId)
}

export async function commitChanges(message: string, directory?: string, serverId?: string): Promise<ActionResult> {
  if (!message.trim()) throw new Error('Empty commit message')
  return runAction('commit', { message }, directory, serverId)
}

export async function pushChanges(
  remote?: string,
  branch?: string,
  directory?: string,
  serverId?: string,
): Promise<ActionResult> {
  return runAction('push', { remote, branch }, directory, serverId)
}

export async function pullChanges(
  remote?: string,
  branch?: string,
  directory?: string,
  serverId?: string,
): Promise<ActionResult> {
  return runAction('pull', { remote, branch }, directory, serverId)
}

export async function getLog(count?: number, directory?: string, serverId?: string): Promise<LogEntry[]> {
  const data = await requestGit('log', directory, serverId, undefined, count)
  if (!Array.isArray(data) || !data.every(isLogEntry)) throw new Error('Invalid Git log')
  return data
}
