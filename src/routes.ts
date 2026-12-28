/**
 * The one page of this app. The frame is the parent route, the pages are its children and lazy loaded.
 * URLs stay German in both languages. `meta`: see src/router/index.ts.
 */
import type { RouteRecordRaw } from 'vue-router'
import OnepagerFrame from '@/frames/onepager/OnepagerFrame.vue'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: OnepagerFrame,
    children: [
      { path: '', component: () => import('@/views/ListView.vue') },
      {
        path: ':pathMatch(.*)*',
        component: () => import('@/views/NotFoundView.vue'),
        meta: { title: 'notFound.title' },
      },
    ],
  },
]
