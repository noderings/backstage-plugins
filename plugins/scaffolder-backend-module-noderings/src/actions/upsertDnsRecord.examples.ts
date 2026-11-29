import { TemplateExample } from '@backstage/plugin-scaffolder-node';
import yaml from 'yaml';

export const examples: TemplateExample[] = [
  {
    description: 'Point a name at the server created in an earlier step',
    example: yaml.stringify({
      steps: [
        {
          id: 'dns',
          action: 'noderings:dns:record:upsert',
          name: 'Add DNS record',
          input: {
            zoneId: '${{ parameters.zoneId }}',
            name: '${{ parameters.hostname }}',
            type: 'A',
            values: ['${{ steps["create-vm"].output.ipv4 }}'],
          },
        },
      ],
    }),
  },
  {
    description: 'Replace a TXT record set',
    example: yaml.stringify({
      steps: [
        {
          id: 'dns-txt',
          action: 'noderings:dns:record:upsert',
          name: 'Set verification record',
          input: {
            zoneId: '3f1c2a7e-0000-4000-8000-000000000000',
            name: '_verify',
            type: 'TXT',
            ttl: 600,
            values: ['site-verification=abc123'],
            allowOverwrite: true,
          },
        },
      ],
    }),
  },
];
