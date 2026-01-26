import { ApiNode, ApiNodeProps } from 'motia/workbench'
import React from 'react'

export const Node: React.FC<ApiNodeProps> = (props) => {
  return (
    <ApiNode {...props}>
      <div className="p-3 min-w-[200px]">
        {/* ヘッダー */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">📊</span>
          <span className="text-lg font-bold text-white">Todo Dashboard</span>
        </div>

        {/* 統計カード */}
        <div className="grid grid-cols-2 gap-2">
          {/* 完了率 */}
          <div className="bg-gradient-to-br from-green-500/20 to-green-600/20 rounded-lg p-2 border border-green-500/30">
            <div className="text-xs text-green-400 uppercase tracking-wide">完了率</div>
            <div className="text-xl font-bold text-green-300">---%</div>
            <div className="w-full bg-gray-700 rounded-full h-1.5 mt-1">
              <div className="bg-green-500 h-1.5 rounded-full w-0"></div>
            </div>
          </div>

          {/* 今日の完了 */}
          <div className="bg-gradient-to-br from-blue-500/20 to-blue-600/20 rounded-lg p-2 border border-blue-500/30">
            <div className="text-xs text-blue-400 uppercase tracking-wide">今日</div>
            <div className="text-xl font-bold text-blue-300">-- 件</div>
            <div className="text-xs text-blue-400/70">完了</div>
          </div>

          {/* 総数 */}
          <div className="bg-gradient-to-br from-purple-500/20 to-purple-600/20 rounded-lg p-2 border border-purple-500/30">
            <div className="text-xs text-purple-400 uppercase tracking-wide">総数</div>
            <div className="text-xl font-bold text-purple-300">-- 件</div>
            <div className="text-xs text-purple-400/70">Todo</div>
          </div>

          {/* ストリーク */}
          <div className="bg-gradient-to-br from-orange-500/20 to-orange-600/20 rounded-lg p-2 border border-orange-500/30">
            <div className="text-xs text-orange-400 uppercase tracking-wide">連続</div>
            <div className="flex items-center gap-1">
              <span className="text-xl font-bold text-orange-300">--</span>
              <span className="text-lg">🔥</span>
            </div>
            <div className="text-xs text-orange-400/70">日達成</div>
          </div>
        </div>

        {/* フッター */}
        <div className="mt-3 pt-2 border-t border-gray-700">
          <div className="text-xs text-gray-500 text-center">
            GET /todos/stats でデータ取得
          </div>
        </div>
      </div>
    </ApiNode>
  )
}
