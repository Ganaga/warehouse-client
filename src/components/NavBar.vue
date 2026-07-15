<template>
  <header class="header">
    <span class="header__brand">gpf-warehouse-admin</span>
    <div class="header__auth">
      <label for="account-select">Compte :</label>
      <select id="account-select" v-model="identity.accountId">
        <option v-for="acc in ACCOUNTS" :key="acc.id" :value="acc.id">
          {{ acc.label }}
        </option>
      </select>
    </div>
  </header>
</template>

<script setup>
import { identity, ACCOUNTS } from '../auth/identity'
</script>
