<template>
  <header role="banner" class="fr-header">
    <div class="fr-header__body">
      <div class="fr-container fr-container--fluid">
        <div class="fr-header__body-row">
          <div class="fr-header__brand fr-enlarge-link">
            <div class="fr-header__brand-top">
              <div class="fr-header__logo">
                <p class="fr-logo">République<br>Française</p>
              </div>
              <div class="fr-header__service">
                <p class="fr-header__service-title">GPF Warehouse Admin</p>
              </div>
            </div>
          </div>
          <div class="fr-header__tools">
            <div class="fr-header__tools-links">
              <div class="fr-select-group">
                <label class="fr-label" for="account-select">Compte</label>
                <select id="account-select" class="fr-select" v-model="identity.accountId">
                  <option v-for="acc in ACCOUNTS" :key="acc.id" :value="acc.id">
                    {{ acc.label }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
import { identity, ACCOUNTS } from '../auth/identity'
</script>
