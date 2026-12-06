<template>
  <view class="status">
    <text id="current">{{ route.fullPath }}</text>
    <text id="result">{{ state.result }}</text>
    <text id="error">{{ state.error }}</text>
    <text id="load-route">{{ state.onLoadRoute }}</text>
    <text id="sync-route">{{ state.afterSyncRoute }}</text>
    <text id="startup">{{ state.startupQuery }}</text>
    <text id="launch">{{ state.launch }}</text>
    <text id="counts">{{ state.counts.before }}/{{ state.counts.enter }}/{{ state.counts.resolve }}/{{ state.counts.after }}</text>
    <text id="trace">{{ state.trace.join('\n') }}</text>
  </view>
</template>

<script setup lang="ts">
import { useRoute } from '@wot-ui/router/x'
import { state } from '../router'

const route = useRoute()
</script>
