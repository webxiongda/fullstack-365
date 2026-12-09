// LeetCode 热题 100（力扣中文站 studyplan/top-100-liked 的分类顺序）
// [题号, slug, 中文名, 难度 E/M/H]
window.ALGO = (() => {
  const GROUPS = [
    ['哈希', '用 Map 记住"见过什么"，把查找从 O(n) 变成 O(1)', [
      [1, 'two-sum', '两数之和', 'E'], [49, 'group-anagrams', '字母异位词分组', 'M'], [128, 'longest-consecutive-sequence', '最长连续序列', 'M']]],
    ['双指针', '两个下标配合移动，避免两层循环', [
      [283, 'move-zeroes', '移动零', 'E'], [11, 'container-with-most-water', '盛最多水的容器', 'M'], [15, '3sum', '三数之和', 'M'], [42, 'trapping-rain-water', '接雨水', 'H']]],
    ['滑动窗口', '维护一个区间，右边扩、左边缩', [
      [3, 'longest-substring-without-repeating-characters', '无重复字符的最长子串', 'M'], [438, 'find-all-anagrams-in-a-string', '找到字符串中所有字母异位词', 'M']]],
    ['子串', '前缀和、单调队列', [
      [560, 'subarray-sum-equals-k', '和为 K 的子数组', 'M'], [239, 'sliding-window-maximum', '滑动窗口最大值', 'H'], [76, 'minimum-window-substring', '最小覆盖子串', 'H']]],
    ['普通数组', '原地操作、前后缀', [
      [53, 'maximum-subarray', '最大子数组和', 'M'], [56, 'merge-intervals', '合并区间', 'M'], [189, 'rotate-array', '轮转数组', 'M'],
      [238, 'product-of-array-except-self', '除自身以外数组的乘积', 'M'], [41, 'first-missing-positive', '缺失的第一个正数', 'H']]],
    ['矩阵', '二维下标和边界', [
      [73, 'set-matrix-zeroes', '矩阵置零', 'M'], [54, 'spiral-matrix', '螺旋矩阵', 'M'], [48, 'rotate-image', '旋转图像', 'M'], [240, 'search-a-2d-matrix-ii', '搜索二维矩阵 II', 'M']]],
    ['链表', '画图！虚拟头节点、快慢指针', [
      [160, 'intersection-of-two-linked-lists', '相交链表', 'E'], [206, 'reverse-linked-list', '反转链表', 'E'], [234, 'palindrome-linked-list', '回文链表', 'E'],
      [141, 'linked-list-cycle', '环形链表', 'E'], [142, 'linked-list-cycle-ii', '环形链表 II', 'M'], [21, 'merge-two-sorted-lists', '合并两个有序链表', 'E'],
      [2, 'add-two-numbers', '两数相加', 'M'], [19, 'remove-nth-node-from-end-of-list', '删除链表的倒数第 N 个结点', 'M'], [24, 'swap-nodes-in-pairs', '两两交换链表中的节点', 'M'],
      [25, 'reverse-nodes-in-k-group', 'K 个一组翻转链表', 'H'], [138, 'copy-list-with-random-pointer', '随机链表的复制', 'M'], [148, 'sort-list', '排序链表', 'M'],
      [23, 'merge-k-sorted-lists', '合并 K 个升序链表', 'H'], [146, 'lru-cache', 'LRU 缓存', 'M']]],
    ['二叉树', '递归：想清楚"这个节点要做什么"', [
      [94, 'binary-tree-inorder-traversal', '二叉树的中序遍历', 'E'], [104, 'maximum-depth-of-binary-tree', '二叉树的最大深度', 'E'], [226, 'invert-binary-tree', '翻转二叉树', 'E'],
      [101, 'symmetric-tree', '对称二叉树', 'E'], [543, 'diameter-of-binary-tree', '二叉树的直径', 'E'], [102, 'binary-tree-level-order-traversal', '二叉树的层序遍历', 'M'],
      [108, 'convert-sorted-array-to-binary-search-tree', '将有序数组转换为二叉搜索树', 'E'], [98, 'validate-binary-search-tree', '验证二叉搜索树', 'M'],
      [230, 'kth-smallest-element-in-a-bst', '二叉搜索树中第 K 小的元素', 'M'], [199, 'binary-tree-right-side-view', '二叉树的右视图', 'M'],
      [114, 'flatten-binary-tree-to-linked-list', '二叉树展开为链表', 'M'], [105, 'construct-binary-tree-from-preorder-and-inorder-traversal', '从前序与中序遍历序列构造二叉树', 'M'],
      [437, 'path-sum-iii', '路径总和 III', 'M'], [236, 'lowest-common-ancestor-of-a-binary-tree', '二叉树的最近公共祖先', 'M'], [124, 'binary-tree-maximum-path-sum', '二叉树中的最大路径和', 'H']]],
    ['图论', 'BFS / DFS / 拓扑排序', [
      [200, 'number-of-islands', '岛屿数量', 'M'], [994, 'rotting-oranges', '腐烂的橘子', 'M'], [207, 'course-schedule', '课程表', 'M'], [208, 'implement-trie-prefix-tree', '实现 Trie（前缀树）', 'M']]],
    ['回溯', '做选择 → 递归 → 撤销选择', [
      [46, 'permutations', '全排列', 'M'], [78, 'subsets', '子集', 'M'], [17, 'letter-combinations-of-a-phone-number', '电话号码的字母组合', 'M'],
      [39, 'combination-sum', '组合总和', 'M'], [22, 'generate-parentheses', '括号生成', 'M'], [79, 'word-search', '单词搜索', 'M'],
      [131, 'palindrome-partitioning', '分割回文串', 'M'], [51, 'n-queens', 'N 皇后', 'H']]],
    ['二分查找', '想清楚区间开闭和收缩方向', [
      [35, 'search-insert-position', '搜索插入位置', 'E'], [74, 'search-a-2d-matrix', '搜索二维矩阵', 'M'],
      [34, 'find-first-and-last-position-of-element-in-sorted-array', '在排序数组中查找元素的第一个和最后一个位置', 'M'],
      [33, 'search-in-rotated-sorted-array', '搜索旋转排序数组', 'M'], [153, 'find-minimum-in-rotated-sorted-array', '寻找旋转排序数组中的最小值', 'M'],
      [4, 'median-of-two-sorted-arrays', '寻找两个正序数组的中位数', 'H']]],
    ['栈', '括号匹配、单调栈', [
      [20, 'valid-parentheses', '有效的括号', 'E'], [155, 'min-stack', '最小栈', 'M'], [394, 'decode-string', '字符串解码', 'M'],
      [739, 'daily-temperatures', '每日温度', 'M'], [84, 'largest-rectangle-in-histogram', '柱状图中最大的矩形', 'H']]],
    ['堆', 'PriorityQueue 求 TopK', [
      [215, 'kth-largest-element-in-an-array', '数组中的第K个最大元素', 'M'], [347, 'top-k-frequent-elements', '前 K 个高频元素', 'M'], [295, 'find-median-from-data-stream', '数据流的中位数', 'H']]],
    ['贪心', '每一步选当前最优，并能说清为什么对', [
      [121, 'best-time-to-buy-and-sell-stock', '买卖股票的最佳时机', 'E'], [55, 'jump-game', '跳跃游戏', 'M'], [45, 'jump-game-ii', '跳跃游戏 II', 'M'], [763, 'partition-labels', '划分字母区间', 'M']]],
    ['动态规划', '定义状态 → 写转移方程 → 确定初始值', [
      [70, 'climbing-stairs', '爬楼梯', 'E'], [118, 'pascals-triangle', '杨辉三角', 'E'], [198, 'house-robber', '打家劫舍', 'M'], [279, 'perfect-squares', '完全平方数', 'M'],
      [322, 'coin-change', '零钱兑换', 'M'], [139, 'word-break', '单词拆分', 'M'], [300, 'longest-increasing-subsequence', '最长递增子序列', 'M'],
      [152, 'maximum-product-subarray', '乘积最大子数组', 'M'], [416, 'partition-equal-subset-sum', '分割等和子集', 'M'], [32, 'longest-valid-parentheses', '最长有效括号', 'H']]],
    ['多维动态规划', '二维表格填表', [
      [62, 'unique-paths', '不同路径', 'M'], [64, 'minimum-path-sum', '最小路径和', 'M'], [5, 'longest-palindromic-substring', '最长回文子串', 'M'],
      [1143, 'longest-common-subsequence', '最长公共子序列', 'M'], [72, 'edit-distance', '编辑距离', 'M']]],
    ['技巧', '位运算、摩尔投票、原地哈希', [
      [136, 'single-number', '只出现一次的数字', 'E'], [169, 'majority-element', '多数元素', 'E'], [75, 'sort-colors', '颜色分类', 'M'],
      [31, 'next-permutation', '下一个排列', 'M'], [287, 'find-the-duplicate-number', '寻找重复数', 'M']]],
  ];

  const LIST = [];
  GROUPS.forEach(([g, tip, ps]) => ps.forEach(([id, slug, name, lv]) => LIST.push({ id, slug, name, lv, group: g, tip })));

  // 做题结果 → 下次重做间隔（天）。看了题解的题必须很快重做，独立做出的题逐步拉长
  const RESULTS = {
    answer: { label: '看了题解', color: '#ff6b6b', next: () => 1 },
    hint: { label: '看了提示才做出', color: '#f5b94a', next: () => 3 },
    self: { label: '独立做出', color: '#3ecf8e', next: streak => [7, 21, 60][Math.min(streak, 2)] },
  };

  return { GROUPS, LIST, RESULTS };
})();
