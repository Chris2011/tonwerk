import { tryOnScopeDispose } from '@vueuse/core';
import { shallowReadonly, shallowRef } from 'vue';
import { useServices } from '@/app/services';

/** Live list of plugins; switching goes through the `plugins.setEnabled` command. */
export function usePluginList() {
  const { plugins, run } = useServices();
  const list = shallowRef(plugins.list());
  const sub = plugins.changed.on(() => (list.value = plugins.list()));
  tryOnScopeDispose(() => sub.dispose());

  const setEnabled = (id: string, enabled: boolean) => run('plugins.setEnabled', { id, enabled });

  return { plugins: shallowReadonly(list), setEnabled };
}
