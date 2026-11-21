import { Emitter } from '@/shared/events';

interface Entry<T> {
  label: string;
  before: T;
  after: T;
}

/**
 * Snapshot undo history (the idea of SoundCraft's copy-on-write undo, kept simple): a transaction
 * clones the state before and after. Undo restores the clone. Transactions that change nothing
 * leave no entry, nested transactions merge into the outer one, a failing one rolls back.
 */
export class History<T> {
  readonly changed = new Emitter<void>();
  private undoStack: Entry<T>[] = [];
  private redoStack: Entry<T>[] = [];
  private depth = 0;

  constructor(
    private readonly read: () => T,
    private readonly write: (state: T) => void,
    private readonly limit = 200,
    private readonly clone: (state: T) => T = (s) => structuredClone(s),
  ) {}

  async transact<R>(label: string, fn: () => R | Promise<R>): Promise<R> {
    if (this.depth > 0) {
      return fn();
    }
    const before = this.clone(this.read());
    this.depth++;
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      this.write(before);
      throw error;
    } finally {
      this.depth--;
    }
    const after = this.clone(this.read());
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      this.undoStack.push({ label, before, after });
      if (this.undoStack.length > this.limit) {
        this.undoStack.shift();
      }
      this.redoStack = [];
      this.changed.emit();
    }
    return result;
  }

  /** Returns the label of the undone step, or undefined when there was nothing to undo. */
  undo(): string | undefined {
    const entry = this.undoStack.pop();
    if (!entry) {
      return undefined;
    }
    this.write(this.clone(entry.before));
    this.redoStack.push(entry);
    this.changed.emit();
    return entry.label;
  }

  redo(): string | undefined {
    const entry = this.redoStack.pop();
    if (!entry) {
      return undefined;
    }
    this.write(this.clone(entry.after));
    this.undoStack.push(entry);
    this.changed.emit();
    return entry.label;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.changed.emit();
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get undoLabel(): string | undefined {
    return this.undoStack.at(-1)?.label;
  }

  get redoLabel(): string | undefined {
    return this.redoStack.at(-1)?.label;
  }
}
