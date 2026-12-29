import React from 'react';
import { ProjectDiagram } from '../components/architecture/ProjectDiagram';
import { ApiDiagram, DataDiagram, FolderTree, MessagesDiagram, ScreensDiagram, SettingsList } from '../components/architecture/SmallDiagrams';
import { ProjectReport } from '../components/overview/ProjectReport';
import { Panel, PanelTitle } from '../components/overview/shared';

export const ArchitecturePage: React.FC = () => (
  <ProjectReport name="architecture">
    {({ name, summary, stack, architecture, featureMap }) => (
      <>
        <header className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-white [overflow-wrap:anywhere]">Architecture of {name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {summary}
            {stack.length > 0 && ` Built with ${stack.join(', ')}.`}
          </p>
        </header>

        {architecture.layers.length > 0 ? (
          <ProjectDiagram architecture={architecture} />
        ) : (
          <Panel>
            <PanelTitle title="No structure to draw yet" note="There is no JavaScript, TypeScript or Python code in this project. Scan it again once it has some." />
          </Panel>
        )}

        {architecture.tables.length > 0 && <DataDiagram tables={architecture.tables} />}

        <div className="gap-6 lg:columns-2 [&>*]:mb-6 [&>*]:break-inside-avoid">
          {architecture.screens.length > 0 && <ScreensDiagram screens={architecture.screens} />}
          {featureMap.source === 'requests' && <ApiDiagram map={featureMap} />}
          {architecture.messages.length > 0 && <MessagesDiagram messages={architecture.messages} />}
          {architecture.settings.length > 0 && <SettingsList settings={architecture.settings} />}
          {architecture.folders.length > 1 && <FolderTree folders={architecture.folders} />}
        </div>
      </>
    )}
  </ProjectReport>
);
