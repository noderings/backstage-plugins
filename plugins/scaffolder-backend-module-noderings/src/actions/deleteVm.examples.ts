import { TemplateExample } from '@backstage/plugin-scaffolder-node';
import yaml from 'yaml';

export const examples: TemplateExample[] = [
  {
    description:
      'Delete a server that Backstage created, after confirming its hostname',
    example: yaml.stringify({
      steps: [
        {
          id: 'delete-vm',
          action: 'noderings:vm:delete',
          name: 'Delete NodeRings server',
          input: {
            vmId: '${{ parameters.vmId }}',
            confirmHostname: '${{ parameters.confirmHostname }}',
          },
        },
      ],
    }),
  },
];
