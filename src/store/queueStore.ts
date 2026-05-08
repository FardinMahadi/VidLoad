import RNFS from 'react-native-fs';
import {create} from 'zustand';
import {onNodeMessage, sendToNode} from '../bridge/NodeBridge';

type JobStatus = 'queued' | 'downloading' | 'done' | 'failed';

export type Job = {
  jobId: string;
  url: string;
  title: string;
  percent: string;
  speed: string;
  status: JobStatus;
};

type QueueStore = {
  jobs: Job[];
  download: (url: string, isPlaylist: boolean, quality: string) => void;
  initBridge: () => void;
};

export const useQueueStore = create<QueueStore>(set => ({
  jobs: [],

  download: (url: string, isPlaylist: boolean, quality) => {
    const jobId = Date.now().toString();
    set(s => ({
      jobs: [
        ...s.jobs,
        {jobId, url, title: url, percent: '0%', speed: '', status: 'queued'},
      ],
    }));
    sendToNode({
      type: 'DOWNLOAD',
      payload: {
        jobId,
        url,
        isPlaylist,
        quality,
        outputDir: RNFS.ExternalDirectoryPath,
      },
    });
  },

  initBridge: () => {
    onNodeMessage(({type, payload}) => {
      set(s => ({
        jobs: s.jobs.map(j =>
          j.jobId !== payload.jobId
            ? j
            : {
                ...j,
                ...(type === 'PROGRESS'
                  ? {
                      percent: payload.percent as string,
                      speed: payload.speed as string,
                      status: 'downloading',
                    }
                  : {}),
                ...(type === 'DONE' ? {status: 'done'} : {}),
                ...(type === 'ERROR' ? {status: 'failed'} : {}),
              },
        ),
      }));
    });
  },
}));
