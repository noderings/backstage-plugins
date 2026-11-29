import { TemplateExample } from '@backstage/plugin-scaffolder-node';
import yaml from 'yaml';

export const examples: TemplateExample[] = [
  {
    description: 'Order a server for the new component and wait until it runs',
    example: yaml.stringify({
      steps: [
        {
          id: 'create-vm',
          action: 'noderings:vm:create',
          name: 'Create NodeRings server',
          input: {
            hostname: '${{ parameters.hostname }}',
            planId: '${{ parameters.planId }}',
            regionId: '${{ parameters.regionId }}',
            distro: 'DISTRO_UBUNTU_24_04',
            sshKeyIds: ['${{ parameters.sshKeyId }}'],
            entityRef: 'resource:default/${{ parameters.hostname }}',
          },
        },
      ],
    }),
  },
  {
    description:
      'Order a server with extra tags and do not wait for it to start',
    example: yaml.stringify({
      steps: [
        {
          id: 'create-vm',
          action: 'noderings:vm:create',
          name: 'Create NodeRings server',
          input: {
            hostname: 'build-runner-1',
            planId: '81dea236-1453-484c-aaf2-564a30aa353b',
            regionId: '506ab941-39ff-4dea-9869-b853284b39a5',
            distro: 'DISTRO_DEBIAN_13',
            sshKeyIds: ['d40b71bb-95ee-4524-9eed-ba93f9b9392d'],
            tags: ['ci', 'ephemeral'],
            waitForStart: false,
          },
        },
      ],
    }),
  },
];
