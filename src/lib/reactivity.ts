type Subscriber<T> = (value: T) => void
type Invalidator<T> = (value?: T) => void
type Unsubscribe = () => void

interface ReactiveSource {
  dependents: Set<ReactiveComputation>
}

interface ReactiveComputation {
  sources: Set<ReactiveSource>
  recompute(): void
}

export interface ReadableRef<T> {
  readonly value: T
  subscribe(
    run: Subscriber<T>,
    invalidate?: Invalidator<T>,
  ): Unsubscribe
}

export interface Ref<T> extends ReadableRef<T> {
  value: T
  set(value: T): void
  update(updater: (value: T) => T): void
}

export type ShallowRef<T> = Ref<T>
export type ComputedRef<T> = ReadableRef<T>

type WatchSource<T> =
  | ReadableRef<T>
  | (() => T)
  | Array<ReadableRef<unknown> | (() => unknown)>

interface WatchOptions {
  immediate?: boolean
}

let activeComputation: ReactiveComputation | null = null

function trackDependency(source: ReactiveSource): void {
  if (!activeComputation) return
  source.dependents.add(activeComputation)
  activeComputation.sources.add(source)
}

function cleanupSources(computation: ReactiveComputation): void {
  for (const source of computation.sources) {
    source.dependents.delete(computation)
  }
  computation.sources.clear()
}

function triggerDependents(source: ReactiveSource): void {
  for (const dependent of [...source.dependents]) {
    dependent.recompute()
  }
}

class RefImpl<T> implements Ref<T>, ReactiveSource {
  public readonly dependents = new Set<ReactiveComputation>()
  private readonly subscribers = new Set<Subscriber<T>>()
  private _value: T

  public constructor(value: T) {
    this._value = value
  }

  public get value(): T {
    trackDependency(this)
    return this._value
  }

  public set value(value: T) {
    if (Object.is(this._value, value)) return
    this._value = value
    this.notify()
  }

  public set(value: T): void {
    this.value = value
  }

  public update(updater: (value: T) => T): void {
    this.value = updater(this._value)
  }

  public subscribe(
    run: Subscriber<T>,
    _invalidate?: Invalidator<T>,
  ): Unsubscribe {
    run(this._value)
    this.subscribers.add(run)
    return () => {
      this.subscribers.delete(run)
    }
  }

  private notify(): void {
    for (const subscriber of [...this.subscribers]) {
      subscriber(this._value)
    }
    triggerDependents(this)
  }
}

class ComputedRefImpl<T>
  implements ComputedRef<T>, ReactiveSource, ReactiveComputation
{
  public readonly dependents = new Set<ReactiveComputation>()
  public readonly sources = new Set<ReactiveSource>()
  private readonly subscribers = new Set<Subscriber<T>>()
  private readonly getter: () => T
  private initialized = false
  private _value!: T

  public constructor(getter: () => T) {
    this.getter = getter
    this.recompute()
  }

  public get value(): T {
    trackDependency(this)
    return this._value
  }

  public subscribe(
    run: Subscriber<T>,
    _invalidate?: Invalidator<T>,
  ): Unsubscribe {
    run(this._value)
    this.subscribers.add(run)
    return () => {
      this.subscribers.delete(run)
    }
  }

  public recompute(): void {
    cleanupSources(this)
    const previousComputation = activeComputation
    activeComputation = this
    const nextValue = this.getter()
    activeComputation = previousComputation

    const changed = !this.initialized || !Object.is(this._value, nextValue)
    this._value = nextValue
    this.initialized = true

    if (!changed) return

    for (const subscriber of [...this.subscribers]) {
      subscriber(this._value)
    }
    triggerDependents(this)
  }
}

class Watcher<T> implements ReactiveComputation {
  public readonly sources = new Set<ReactiveSource>()
  private readonly getter: () => T
  private readonly callback: (value: T, oldValue: T | undefined) => void
  private currentValue: T | undefined
  private initialized = false

  public constructor(
    getter: () => T,
    callback: (value: T, oldValue: T | undefined) => void,
    immediate = false,
  ) {
    this.getter = getter
    this.callback = callback

    const initialValue = this.collect()
    this.currentValue = initialValue
    this.initialized = true

    if (immediate) {
      this.callback(initialValue, undefined)
    }
  }

  public recompute(): void {
    const previousValue = this.currentValue
    const nextValue = this.collect()

    if (this.initialized && Object.is(previousValue, nextValue)) {
      return
    }

    this.currentValue = nextValue
    this.initialized = true
    this.callback(nextValue, previousValue)
  }

  public stop(): void {
    cleanupSources(this)
  }

  private collect(): T {
    cleanupSources(this)
    const previousComputation = activeComputation
    activeComputation = this
    const value = this.getter()
    activeComputation = previousComputation
    return value
  }
}

function toGetter<T>(source: WatchSource<T>): () => T {
  if (Array.isArray(source)) {
    return (() =>
      source.map((entry) =>
        typeof entry === "function" ? entry() : entry.value,
      )) as () => T
  }
  if (typeof source === "function") {
    return source
  }
  return () => source.value
}

export function ref<T>(value: T): Ref<T> {
  return new RefImpl(value)
}

export function shallowRef<T>(value: T): ShallowRef<T> {
  return new RefImpl(value)
}

export function computed<T>(getter: () => T): ComputedRef<T> {
  return new ComputedRefImpl(getter)
}

export function watch<T>(
  source: WatchSource<T>,
  callback: (value: T, oldValue: T | undefined) => void,
  options?: WatchOptions,
): Unsubscribe {
  const watcher = new Watcher(toGetter(source), callback, options?.immediate)
  return () => {
    watcher.stop()
  }
}

