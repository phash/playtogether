package com.playtogether.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "user_preferences")

class UserPreferencesRepository(private val context: Context) {

    private object Keys {
        val PLAYER_NAME = stringPreferencesKey("player_name")
        val LAST_ROOM_CODE = stringPreferencesKey("last_room_code")
        val RECONNECT_TOKEN = stringPreferencesKey("reconnect_token")
    }

    val playerName: Flow<String> = context.dataStore.data.map { prefs ->
        prefs[Keys.PLAYER_NAME] ?: ""
    }

    suspend fun savePlayerName(name: String) {
        context.dataStore.edit { prefs ->
            prefs[Keys.PLAYER_NAME] = name
        }
    }

    /**
     * Saves the current room and its reconnect token for auto-reconnect after process death
     */
    suspend fun saveLastRoom(code: String?, reconnectToken: String?) {
        context.dataStore.edit { prefs ->
            if (code != null && reconnectToken != null) {
                prefs[Keys.LAST_ROOM_CODE] = code
                prefs[Keys.RECONNECT_TOKEN] = reconnectToken
            } else {
                prefs.remove(Keys.LAST_ROOM_CODE)
                prefs.remove(Keys.RECONNECT_TOKEN)
            }
        }
    }

    /**
     * Gets the last room code (blocking read for init)
     */
    suspend fun getLastRoomCode(): String? {
        return context.dataStore.data.first()[Keys.LAST_ROOM_CODE]
    }

    /**
     * Gets the reconnect token of the last room (blocking read for init)
     */
    suspend fun getReconnectToken(): String? {
        return context.dataStore.data.first()[Keys.RECONNECT_TOKEN]
    }
}
