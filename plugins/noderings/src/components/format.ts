import type { VirtualMachineSummary } from '@noderings/backstage-plugin-noderings-common';

export function location(vm: VirtualMachineSummary): string {
  return [vm.city, vm.country].filter(Boolean).join(', ') || '–';
}

export function size(vm: VirtualMachineSummary): string {
  const parts: string[] = [];
  if (vm.vcpus) parts.push(`${vm.vcpus} vCPU`);
  if (vm.memoryMb) {
    parts.push(
      vm.memoryMb >= 1024
        ? `${Math.round((vm.memoryMb / 1024) * 10) / 10} GB RAM`
        : `${vm.memoryMb} MB RAM`,
    );
  }
  return parts.join(' / ') || '–';
}

export function date(iso?: string): string {
  if (!iso) return '–';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(0, 10);
}

export function billing(type?: string): string {
  if (type === 'BILLING_TYPE_USAGE') return 'hourly';
  if (type === 'BILLING_TYPE_SUBSCRIPTION') return 'monthly';
  return '';
}
