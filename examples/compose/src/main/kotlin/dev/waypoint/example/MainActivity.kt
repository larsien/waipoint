package dev.waypoint.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.waypoint.android.Waypoint

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                // The one line a Waypoint user writes.
                Waypoint {
                    DemoScreen()
                }
            }
        }
    }
}

@Composable
fun DemoScreen() {
    Surface(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(
                text = "Waypoint demo",
                style = MaterialTheme.typography.headlineSmall,
            )
            Text(
                text = "Long-press anything for half a second — its source reference " +
                    "is copied instantly. Double-tap the top-right corner to toggle " +
                    "Waypoint off.",
                style = MaterialTheme.typography.bodyMedium,
            )

            CounterCard()

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Button(onClick = {}) { Text("Primary") }
                OutlinedButton(onClick = {}) { Text("Secondary") }
            }

            PricingCard(plan = "Pro", price = "$19/mo")
        }
    }
}

@Composable
fun CounterCard() {
    var count by remember { mutableIntStateOf(0) }
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Tapped $count times", style = MaterialTheme.typography.titleMedium)
            Button(onClick = { count++ }) { Text("Tap me") }
        }
    }
}

@Composable
fun PricingCard(plan: String, price: String) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(plan, style = MaterialTheme.typography.titleLarge)
            Text(price, style = MaterialTheme.typography.bodyLarge)
        }
    }
}
